package com.whatsnewpeeps.service;

import com.whatsnewpeeps.ai.AiOutputValidator;
import com.whatsnewpeeps.ai.ArticleBrief;
import com.whatsnewpeeps.ai.LlmService;
import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.StoryClusterRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Summaries. Every article gets a publisher excerpt (labelled EXCERPT). When an LLM key is configured,
 * the highest-ranked stories get an AI summary (labelled AI) generated from all participating reports,
 * validated before use, and regenerated when new reports join the story.
 */
@Service
public class NewsSummarizationService {

    private static final Logger log = LoggerFactory.getLogger(NewsSummarizationService.class);

    private final LlmService llm;
    private final AiOutputValidator validator;
    private final StoryClusterRepository clusters;
    private final ArticleRepository articles;
    private final CountryGazetteer gazetteer;
    private final AppProperties props;

    public NewsSummarizationService(LlmService llm, AiOutputValidator validator, StoryClusterRepository clusters,
                                    ArticleRepository articles, CountryGazetteer gazetteer, AppProperties props) {
        this.llm = llm;
        this.validator = validator;
        this.clusters = clusters;
        this.articles = articles;
        this.gazetteer = gazetteer;
        this.props = props;
    }

    /** First sentences of the publisher's own description, up to ~320 characters. Never invents text. */
    public static String excerpt(String description, String title) {
        if (description == null || description.isBlank()) return null;
        if (TextUtils.normalizeTitle(description).equals(TextUtils.normalizeTitle(title))) return null;
        StringBuilder sb = new StringBuilder();
        for (String s : TextUtils.sentences(description)) {
            if (sb.length() > 0 && sb.length() + s.length() > 320) break;
            if (sb.length() > 0) sb.append(' ');
            sb.append(s);
            if (sb.length() > 200) break;
        }
        return TextUtils.truncate(sb.toString(), 360);
    }

    /** Generates / refreshes AI summaries for the top stories, within the per-run budget. */
    public int summarizeTopStories() {
        if (!llm.enabled()) return 0;
        Instant since = Instant.now().minus(Duration.ofHours(36));
        List<StoryCluster> top = clusters.topSince(since, PageRequest.of(0, 150));
        int budget = props.getAi().getMaxClusterSummariesPerRun();
        int done = 0;
        for (StoryCluster c : top) {
            if (done >= budget) break;
            boolean needs = !"AI".equals(c.summaryType) || c.articleCount > c.summaryArticleCount;
            if (!needs) continue;
            done++;
            List<Article> members = articles.findByStoryClusterIdOrderByPublishedAtAsc(c.id);
            List<ArticleBrief> briefs = pickBriefs(members);
            var insight = llm.analyzeCluster(briefs).flatMap(i -> validator.validate(i, briefs));
            if (insight.isEmpty()) {
                // Record the attempt so we do not retry the same input every run.
                c.summaryArticleCount = c.articleCount;
                if (!"AI".equals(c.summaryType)) c.summaryType = c.summary == null ? null : "EXCERPT";
                clusters.save(c);
                continue;
            }
            var v = insight.get();
            c.summary = v.summary();
            c.summaryType = "AI";
            c.summaryArticleCount = c.articleCount;
            c.summaryGeneratedAt = Instant.now();
            c.developingHint = v.developing();
            if (v.primaryCategory() != null) c.primaryCategory = v.primaryCategory();
            List<String> kw = new ArrayList<>(v.keywords());
            kw.addAll(v.people());
            kw.addAll(v.organizations());
            c.keywords = TextUtils.joinCsv(kw, 600);
            if (!v.countries().isEmpty()) {
                c.country = v.countries().get(0);
                c.region = gazetteer.navRegionOf(c.country);
            }
            clusters.save(c);
            applyToArticles(members, v);
        }
        if (done > 0) log.info("AI summarised {} stories", done);
        return done;
    }

    private void applyToArticles(List<Article> members, AiOutputValidator.Validated v) {
        for (Article a : members) {
            if (!v.categories().isEmpty()) {
                Set<String> cats = new LinkedHashSet<>(v.categories());
                cats.addAll(articles.categorySlugs(a.id).stream().limit(1).toList()); // keep the feed's own section
                articles.clearCategories(a.id);
                articles.addCategories(a.id, cats);
                a.primaryCategory = v.primaryCategory() != null ? v.primaryCategory() : a.primaryCategory;
            }
            if (a.country == null && !v.countries().isEmpty()) {
                a.country = v.countries().get(0);
                a.region = gazetteer.navRegionOf(a.country);
            }
            if (!v.countries().isEmpty()) {
                LinkedHashSet<String> cs = new LinkedHashSet<>(TextUtils.splitCsv(a.countries));
                cs.addAll(v.countries());
                a.countries = String.join(",", cs);
            }
            if (a.people == null) a.people = TextUtils.joinCsv(v.people(), 500);
            if (a.organizations == null) a.organizations = TextUtils.joinCsv(v.organizations(), 500);
            List<String> kw = new ArrayList<>(TextUtils.splitCsv(a.keywords));
            kw.addAll(v.keywords());
            a.keywords = TextUtils.joinCsv(kw, 600);
            a.aiProcessed = true;
            articles.save(a);
        }
    }

    /** Up to 8 reports, one per publisher first (newest), so the model sees the breadth of coverage. */
    static List<ArticleBrief> pickBriefs(List<Article> members) {
        List<Article> newestFirst = new ArrayList<>(members);
        newestFirst.sort(Comparator.comparing((Article a) -> a.publishedAt).reversed());
        LinkedHashMap<String, Article> perPublisher = new LinkedHashMap<>();
        for (Article a : newestFirst) perPublisher.putIfAbsent(a.publisher, a);
        List<Article> chosen = new ArrayList<>(perPublisher.values());
        for (Article a : newestFirst) {
            if (chosen.size() >= 8) break;
            if (!chosen.contains(a)) chosen.add(a);
        }
        return chosen.stream().limit(8)
                .map(a -> new ArticleBrief(a.publisher, a.title, a.description, a.publishedAt)).toList();
    }
}
