package com.whatsnewpeeps.text;

import org.jsoup.Jsoup;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Text helpers. Everything coming from external feeds is untrusted: it is reduced to plain text
 * here (markup, scripts and attributes are dropped) before it is stored or displayed.
 */
public final class TextUtils {

    private TextUtils() {}

    public static final Set<String> STOPWORDS = Set.copyOf(Arrays.asList(
            "a", "an", "the", "and", "or", "but", "if", "of", "to", "in", "on", "at", "by", "for", "with", "from", "as",
            "is", "are", "was", "were", "be", "been", "being", "has", "have", "had", "do", "does", "did", "it", "its",
            "this", "that", "these", "those", "he", "she", "they", "them", "his", "her", "their", "we", "our", "you",
            "your", "i", "not", "no", "yes", "so", "up", "out", "off", "into", "over", "under", "than", "then", "there",
            "here", "about", "after", "before", "amid", "during", "against", "between", "while", "who", "what", "when",
            "where", "why", "how", "which", "will", "would", "could", "should", "can", "may", "might", "must", "says",
            "said", "say", "new", "news", "live", "update", "updates", "latest", "report", "reports", "reported",
            "video", "watch", "photos", "pictures", "year", "years", "day", "days", "week", "weeks", "month", "months",
            "first", "last", "more", "most", "just", "also", "still", "now", "today", "yesterday", "tomorrow", "all",
            "any", "some", "one", "two", "three", "get", "gets", "got", "make", "makes", "made", "take", "takes", "over",
            "back", "down", "only", "other", "people", "because", "via", "per", "very", "too", "own", "set", "sets",
            "like", "being", "what's", "here's", "it's", "according", "around", "across", "big", "top", "next",
            "again", "us", "him", "my", "me", "time", "times", "way", "says", "told", "tell", "tells"));

    private static final Pattern WS = Pattern.compile("\\s+");
    private static final Pattern NON_ALNUM = Pattern.compile("[^\\p{L}\\p{N} ]+");
    private static final Pattern TOKEN_SPLIT = Pattern.compile("[^\\p{L}\\p{N}']+");
    private static final Pattern SENTENCE_SPLIT = Pattern.compile("(?<=[.!?])\\s+(?=[\\p{Lu}\"'‘“])");
    private static final Pattern PUBLISHER_SUFFIX = Pattern.compile("\\s+[|\\-–—]\\s+[^|\\-–—]{2,40}$");

    /** Strip all markup and collapse whitespace. Returns null for blank input. */
    public static String plainText(String htmlOrText, int maxLen) {
        if (htmlOrText == null) return null;
        String text = Jsoup.parse(htmlOrText).text();
        text = WS.matcher(text).replaceAll(" ").trim();
        if (text.isEmpty()) return null;
        return truncate(text, maxLen);
    }

    public static String truncate(String s, int maxLen) {
        if (s == null || s.length() <= maxLen) return s;
        int cut = s.lastIndexOf(' ', maxLen - 1);
        if (cut < maxLen / 2) cut = maxLen - 1;
        return s.substring(0, cut).trim() + "…";
    }

    /** Removes a trailing " - Publisher" style suffix that aggregators append to headlines. */
    public static String stripPublisherSuffix(String title, String publisher) {
        if (title == null || publisher == null) return title;
        var m = PUBLISHER_SUFFIX.matcher(title);
        if (m.find()) {
            String suffix = m.group().replaceAll("^\\s+[|\\-–—]\\s+", "").toLowerCase(Locale.ROOT);
            String pub = publisher.toLowerCase(Locale.ROOT);
            if (pub.contains(suffix) || suffix.contains(pub)) {
                return title.substring(0, m.start()).trim();
            }
        }
        return title;
    }

    public static String normalizeTitle(String title) {
        if (title == null) return "";
        String t = NON_ALNUM.matcher(title.toLowerCase(Locale.ROOT)).replaceAll(" ");
        return WS.matcher(t).replaceAll(" ").trim();
    }

    /** Lower-cased, stop-word-free, lightly stemmed tokens. */
    public static List<String> tokens(String text) {
        if (text == null) return List.of();
        List<String> out = new ArrayList<>();
        for (String raw : TOKEN_SPLIT.split(text.toLowerCase(Locale.ROOT))) {
            String t = raw.replaceAll("^'+|'+$", "");
            if (t.endsWith("'s")) t = t.substring(0, t.length() - 2);
            if (t.length() < 3 || STOPWORDS.contains(t) || t.chars().allMatch(Character::isDigit) && t.length() < 4) continue;
            out.add(stem(t));
        }
        return out;
    }

    static String stem(String t) {
        if (t.length() > 5 && t.endsWith("ies")) return t.substring(0, t.length() - 3) + "y";
        if (t.length() > 4 && t.endsWith("es") && (t.endsWith("ches") || t.endsWith("shes") || t.endsWith("xes"))) return t.substring(0, t.length() - 2);
        if (t.length() > 4 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us") && !t.endsWith("is")) return t.substring(0, t.length() - 1);
        return t;
    }

    public static List<String> sentences(String text) {
        if (text == null || text.isBlank()) return List.of();
        return Arrays.stream(SENTENCE_SPLIT.split(text.trim())).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public static String sha256(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] d = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * Validates that a URL is absolute http(s) with a host and no credentials. Returns the URL
     * string or null when it is unsafe (javascript:, data:, relative, etc.).
     */
    public static String safeHttpUrl(String url) {
        if (url == null) return null;
        String trimmed = url.trim();
        if (trimmed.isEmpty() || trimmed.length() > 2000) return null;
        try {
            URI uri = new URI(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) return null;
            if (uri.getHost() == null || uri.getUserInfo() != null) return null;
            return uri.toString();
        } catch (Exception e) {
            return null;
        }
    }

    /** Canonical form used for duplicate detection: lower-case host, no fragment, no tracking params, no trailing slash. */
    public static String canonicalUrl(String url) {
        try {
            URI uri = new URI(url);
            String query = uri.getRawQuery();
            String cleanedQuery = null;
            if (query != null) {
                cleanedQuery = Arrays.stream(query.split("&"))
                        .filter(p -> !p.toLowerCase(Locale.ROOT).matches("^(utm_[a-z]+|cmp|at_[a-z_]+|ref|rss|ito|guccounter|fbclid|gclid|ocid|traffic_source)(=.*)?$"))
                        .sorted()
                        .reduce((a, b) -> a + "&" + b).orElse(null);
            }
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            String path = uri.getRawPath() == null ? "" : uri.getRawPath().replaceAll("/+$", "");
            return host + path + (cleanedQuery == null ? "" : "?" + cleanedQuery);
        } catch (Exception e) {
            return url;
        }
    }

    public static String joinCsv(Collection<String> items, int maxLen) {
        if (items == null || items.isEmpty()) return null;
        String s = String.join(", ", new LinkedHashSet<>(items));
        return s.length() > maxLen ? s.substring(0, s.lastIndexOf(", ", maxLen) > 0 ? s.lastIndexOf(", ", maxLen) : maxLen) : s;
    }

    public static List<String> splitCsv(String s) {
        if (s == null || s.isBlank()) return List.of();
        return Arrays.stream(s.split(",")).map(String::trim).filter(x -> !x.isEmpty()).toList();
    }
}
