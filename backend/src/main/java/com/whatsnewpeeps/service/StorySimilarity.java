package com.whatsnewpeeps.service;

import com.whatsnewpeeps.text.TextUtils;

import java.util.*;

/** Pure similarity maths for story clustering (kept separate for unit testing). */
public final class StorySimilarity {

    private StorySimilarity() {}

    public record Signature(Map<String, Integer> tf, Set<String> titleTokens, Set<String> distinctive) {}

    public static Signature signature(String title, String description, Set<String> geoTokens) {
        List<String> tt = TextUtils.tokens(title);
        List<String> dt = TextUtils.tokens(description);
        Map<String, Integer> tf = new HashMap<>();
        for (String t : tt) tf.merge(t, 2, Integer::sum);
        for (String t : dt) tf.merge(t, 1, Integer::sum);
        Set<String> distinctive = new HashSet<>(tf.keySet());
        distinctive.removeAll(geoTokens);
        return new Signature(tf, new HashSet<>(tt), distinctive);
    }

    public static double cosine(Map<String, Integer> a, Map<String, Integer> b) {
        if (a.isEmpty() || b.isEmpty()) return 0;
        double dot = 0, na = 0, nb = 0;
        for (var e : a.entrySet()) {
            na += e.getValue() * e.getValue();
            Integer v = b.get(e.getKey());
            if (v != null) dot += e.getValue() * v;
        }
        for (int v : b.values()) nb += v * v;
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    public static double overlap(Set<String> a, Set<String> b) {
        if (a.isEmpty() || b.isEmpty()) return 0;
        int inter = 0;
        for (String s : a) if (b.contains(s)) inter++;
        return (double) inter / Math.min(a.size(), b.size());
    }

    public static int sharedDistinctive(Signature a, Signature b) {
        int n = 0;
        for (String s : a.distinctive()) if (b.distinctive().contains(s)) n++;
        return n;
    }

    /**
     * Combined score in [0,1]. Returns 0 unless the two reports share at least two non-geographic
     * terms, so stories that only mention the same country are never merged.
     */
    public static double score(Signature a, Signature b) {
        if (sharedDistinctive(a, b) < 2) return 0;
        return 0.55 * cosine(a.tf(), b.tf()) + 0.45 * overlap(a.titleTokens(), b.titleTokens());
    }
}
