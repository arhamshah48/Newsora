package com.whatsnewpeeps.ai;

import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.text.TextUtils;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Guards against unsupported AI output: unknown categories / countries are dropped, and a summary
 * is rejected if it contains any number that does not appear in the source reports (a cheap but
 * effective check against invented figures) or is implausibly long/short.
 */
@Component
public class AiOutputValidator {

    public static final Set<String> CATEGORIES = Set.of("world", "politics", "business", "technology", "ai",
            "cybersecurity", "science", "health", "sports", "entertainment", "environment", "travel", "lifestyle", "education");

    private static final Pattern NUMBER = Pattern.compile("\\d+(?:[.,]\\d+)*");

    private final CountryGazetteer gazetteer;

    public AiOutputValidator(CountryGazetteer gazetteer) {
        this.gazetteer = gazetteer;
    }

    public record Validated(String summary, String primaryCategory, List<String> categories, List<String> countries,
                            List<String> organizations, List<String> people, List<String> keywords, boolean developing) {}

    public Optional<Validated> validate(ClusterInsight in, List<ArticleBrief> sources) {
        if (in == null) return Optional.empty();
        String summary = TextUtils.plainText(in.summary(), 1200);
        if (summary == null || summary.length() < 40 || summary.length() > 1100) return Optional.empty();
        if (TextUtils.sentences(summary).size() > 6) return Optional.empty();

        StringBuilder src = new StringBuilder();
        for (ArticleBrief b : sources) src.append(b.title()).append(' ').append(Objects.toString(b.description(), "")).append(' ');
        Set<String> sourceNumbers = numbers(src.toString());
        for (String n : numbers(summary)) {
            if (!sourceNumbers.contains(n)) return Optional.empty();
        }

        String primary = in.primaryCategory() == null ? null : in.primaryCategory().trim().toLowerCase(Locale.ROOT);
        if (!CATEGORIES.contains(primary)) primary = null;
        LinkedHashSet<String> cats = new LinkedHashSet<>();
        if (primary != null) cats.add(primary);
        for (String c : safe(in.secondaryCategories())) {
            String s = c.trim().toLowerCase(Locale.ROOT);
            if (CATEGORIES.contains(s) && cats.size() < 4) cats.add(s);
        }
        List<String> countries = safe(in.countries()).stream().map(c -> c.trim().toUpperCase(Locale.ROOT))
                .filter(gazetteer::isValidIso).distinct().limit(6).toList();
        return Optional.of(new Validated(summary, primary, new ArrayList<>(cats), countries,
                cleanList(in.organizations(), 8), cleanList(in.people(), 8), cleanList(in.keywords(), 8), in.developing()));
    }

    private static Set<String> numbers(String s) {
        Set<String> out = new HashSet<>();
        Matcher m = NUMBER.matcher(s);
        while (m.find()) out.add(m.group().replace(",", ""));
        return out;
    }

    private static List<String> safe(List<String> l) { return l == null ? List.of() : l.stream().filter(Objects::nonNull).toList(); }

    private static List<String> cleanList(List<String> l, int max) {
        return safe(l).stream().map(s -> TextUtils.plainText(s, 80)).filter(Objects::nonNull)
                .filter(s -> s.length() >= 2).distinct().limit(max).toList();
    }
}
