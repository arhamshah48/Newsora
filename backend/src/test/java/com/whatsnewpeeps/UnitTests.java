package com.whatsnewpeeps;

import com.whatsnewpeeps.ai.AiOutputValidator;
import com.whatsnewpeeps.ai.ArticleBrief;
import com.whatsnewpeeps.ai.ClusterInsight;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.provider.*;
import com.whatsnewpeeps.service.*;
import com.whatsnewpeeps.text.TextUtils;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.*;

class UnitTests {

    static final CountryGazetteer GAZ = new CountryGazetteer();

    static byte[] fixture(String name) throws Exception {
        try (InputStream in = UnitTests.class.getResourceAsStream("/fixtures/" + name)) {
            return in.readAllBytes();
        }
    }

    // ---------- text & URL safety

    @Test
    void plainTextStripsMarkupAndScripts() {
        assertThat(TextUtils.plainText("<p>Hi <script>alert(1)</script><b>there</b></p>", 100)).isEqualTo("Hi there");
        assertThat(TextUtils.plainText("   ", 10)).isNull();
    }

    @Test
    void unsafeUrlsAreRejected() {
        assertThat(TextUtils.safeHttpUrl("javascript:alert(1)")).isNull();
        assertThat(TextUtils.safeHttpUrl("data:text/html,x")).isNull();
        assertThat(TextUtils.safeHttpUrl("/relative")).isNull();
        assertThat(TextUtils.safeHttpUrl("https://user:pw@example.org/")).isNull();
        assertThat(TextUtils.safeHttpUrl("https://example.org/a?b=1")).isEqualTo("https://example.org/a?b=1");
    }

    @Test
    void canonicalUrlDropsTrackingParams() {
        assertThat(TextUtils.canonicalUrl("https://www.Example.org/a/?utm_source=x&id=3#frag"))
                .isEqualTo(TextUtils.canonicalUrl("https://example.org/a?id=3"));
    }

    @Test
    void publisherSuffixIsStripped() {
        assertThat(TextUtils.stripPublisherSuffix("Markets fall sharply - Reuters", "Reuters")).isEqualTo("Markets fall sharply");
        assertThat(TextUtils.stripPublisherSuffix("Talks resume - officials say", "Reuters")).isEqualTo("Talks resume - officials say");
    }

    // ---------- geography

    @Test
    void detectsCountriesFromNamesCitiesAndDemonyms() {
        var g = GAZ.analyze("Ukrainian forces push back near Kharkiv", "Officials in Kyiv and Moscow traded accusations.");
        assertThat(g.primary()).isEqualTo("UA");
        assertThat(g.countries()).contains("UA", "RU");
        assertThat(g.region()).isEqualTo("europe");
    }

    @Test
    void longerPhrasesWinOverShorterAliases() {
        assertThat(GAZ.analyze("Storm hits New Jersey coast", null).primary()).isEqualTo("US");
        assertThat(GAZ.analyze("Latin American leaders meet", null).primary()).isNull();
        assertThat(GAZ.analyze("Latin American leaders meet", null).region()).isEqualTo("latin-america");
        assertThat(GAZ.analyze("Fishing fleets in the Indian Ocean", null).primary()).isNull();
        assertThat(GAZ.analyze("Indiana voters head to polls", null).primary()).isNull();
    }

    @Test
    void regionsAndCountryLookups() {
        assertThat(GAZ.countriesInRegion("middle-east")).contains("IL", "SA", "IR");
        assertThat(GAZ.navRegionOf("IN")).isEqualTo("india");
        assertThat(GAZ.isoForPhrase("Germany")).contains("DE");
        assertThat(GAZ.isoForPhrase("banana")).isEmpty();
    }

    // ---------- categorisation

    final NewsCategorizationService cat = new NewsCategorizationService();

    @Test
    void classifiesWithMultipleCategories() {
        var c = cat.classify("EU lawmakers vote on artificial intelligence rules",
                "The parliament approved legislation regulating AI chatbots.", null, 0);
        assertThat(c.categories()).contains("ai", "politics", "technology");
    }

    @Test
    void feedHintBreaksTies() {
        var c = cat.classify("Quarterly results beat expectations", null, "business", 0);
        assertThat(c.primary()).isEqualTo("business");
    }

    @Test
    void bareAiIsCaseSensitive() {
        assertThat(cat.classify("Ai Weiwei opens exhibition", null, null, 0).categories()).doesNotContain("ai");
        assertThat(cat.classify("New AI model released", null, null, 0).categories()).contains("ai");
    }

    @Test
    void extractsEntitiesButNotSentenceStartWords() {
        List<String> e = cat.extractEntities("The European Central Bank holds rates as Christine Lagarde warns", null);
        assertThat(e).contains("European Central Bank", "Christine Lagarde");
        assertThat(e).doesNotContain("The");
    }

    // ---------- clustering

    @Test
    void sameEventScoresHighDifferentEventsScoreZero() {
        var geo = GAZ.geoTokens();
        var a = StorySimilarity.signature("Magnitude 7.1 earthquake strikes off coast of Japan, tsunami warning issued",
                "A powerful earthquake struck off northeastern Japan, prompting a tsunami warning.", geo);
        var b = StorySimilarity.signature("Japan issues tsunami warning after strong earthquake",
                "Authorities issued a tsunami warning after a magnitude 7.1 earthquake.", geo);
        var c = StorySimilarity.signature("Japan's economy grows faster than expected",
                "Japan's GDP expanded in the third quarter.", geo);
        assertThat(StorySimilarity.score(a, b)).isGreaterThan(0.42);
        assertThat(StorySimilarity.score(a, c)).isLessThan(0.30);
    }

    @Test
    void sharingOnlyACountryIsNotEnough() {
        var geo = GAZ.geoTokens();
        var a = StorySimilarity.signature("France election results announced", null, geo);
        var b = StorySimilarity.signature("France wildfire spreads", null, geo);
        assertThat(StorySimilarity.score(a, b)).isZero();
    }

    // ---------- ranking

    @Test
    void moreIndependentCoverageAndRecencyRankHigher() {
        double wide = NewsRankingService.score(new NewsRankingService.Inputs(6, 0.9, 1, "world", 2, 0.35));
        double narrow = NewsRankingService.score(new NewsRankingService.Inputs(1, 0.9, 1, "world", 2, 0.35));
        double old = NewsRankingService.score(new NewsRankingService.Inputs(6, 0.9, 40, "world", 2, 0.35));
        assertThat(wide).isGreaterThan(narrow);
        assertThat(wide).isGreaterThan(old);
    }

    // ---------- summaries

    @Test
    void excerptUsesPublisherTextOnly() {
        String ex = NewsSummarizationService.excerpt("First sentence here. Second sentence follows. Third one is long enough to be cut off eventually because it keeps going and going and going and going and going and going and going and going.", "Title");
        assertThat(ex).startsWith("First sentence here. Second sentence follows.");
        assertThat(NewsSummarizationService.excerpt("Title", "Title")).isNull();
    }

    @Test
    void validatorRejectsInventedNumbersAndUnknownCategories() {
        var v = new AiOutputValidator(GAZ);
        var src = List.of(new ArticleBrief("P", "Floods kill 12 in Kenya", "Officials said 12 people died.", Instant.now()));
        var good = new ClusterInsight("Floods in Kenya have killed 12 people, officials said. Rescue efforts continue.",
                "environment", List.of("world", "bogus"), List.of("KE", "XX"), List.of(), List.of(), List.of("floods"), true);
        var bad = new ClusterInsight("Floods in Kenya have killed 40 people, officials said, and thousands are displaced.",
                "environment", List.of(), List.of("KE"), List.of(), List.of(), List.of(), false);
        var ok = v.validate(good, src);
        assertThat(ok).isPresent();
        assertThat(ok.get().categories()).containsExactly("environment", "world");
        assertThat(ok.get().countries()).containsExactly("KE");
        assertThat(v.validate(bad, src)).isEmpty();
    }

    // ---------- providers

    @Test
    void parsesRssWithImagesAndKeepsMarkupForLaterSanitising() throws Exception {
        List<FetchedItem> items = RssFeedProvider.parse(fixture("sample-rss.xml"), "Fixture", 10);
        assertThat(items).hasSize(2);
        assertThat(items.get(0).imageUrl()).isEqualTo("https://example.org/large.jpg");
        assertThat(items.get(0).publishedAt()).isEqualTo(Instant.parse("2026-12-16T10:00:00Z"));
        assertThat(items.get(1).imageUrl()).isEqualTo("https://example.org/enc.jpg");
        assertThat(TextUtils.plainText(items.get(0).description(), 200)).isEqualTo("Synthetic description. Bold text.");
    }

    @Test
    void rejectsFeedsWithDoctypes() {
        assertThatThrownBy(() -> RssFeedProvider.parse(fixture("xxe-rss.xml"), "x", 10)).isInstanceOf(ProviderException.class);
    }

    @Test
    void parsesGdacsHazardsWithCoordinates() throws Exception {
        List<FetchedItem> items = new GdacsProvider(null).parse(fixture("gdacs.xml"));
        assertThat(items).hasSize(1);
        assertThat(items.get(0).hazard().type()).isEqualTo("WEATHER");
        assertThat(items.get(0).hazard().lat()).isEqualTo(-18.5);
        assertThat(items.get(0).hazard().severity()).isEqualTo("orange");
    }

    @Test
    void parsesUsgsGeoJson() throws Exception {
        String json = """
                {"features":[{"id":"t1","properties":{"mag":6.4,"place":"test","time":1765879200000,"url":"https://example.org/q","title":"M 6.4 - test"},
                "geometry":{"coordinates":[142.1,38.2,10]}}]}""";
        List<FetchedItem> items = new UsgsEarthquakeProvider(null).parse(json.getBytes());
        assertThat(items.get(0).hazard().lat()).isEqualTo(38.2);
        assertThat(items.get(0).hazard().lon()).isEqualTo(142.1);
        assertThat(items.get(0).hazard().severity()).isEqualTo("orange");
    }
}
