package com.whatsnewpeeps.geo;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Detects which countries an article is about using a gazetteer derived from Natural Earth
 * (names, demonyms, capitals, major cities and sub-national units). Coordinates are country label
 * points: they are only ever used as country-level indicators, never as precise event locations.
 */
@Component
public class CountryGazetteer {

    /** Region slugs used throughout the product (navigation "Regional news"). */
    public static final Map<String, String> REGION_NAMES = new LinkedHashMap<>();
    static {
        REGION_NAMES.put("canada", "Canada");
        REGION_NAMES.put("united-states", "United States");
        REGION_NAMES.put("india", "India");
        REGION_NAMES.put("europe", "Europe");
        REGION_NAMES.put("middle-east", "Middle East");
        REGION_NAMES.put("asia-pacific", "Asia-Pacific");
        REGION_NAMES.put("africa", "Africa");
        REGION_NAMES.put("latin-america", "Latin America");
    }

    /** Phrases that must be consumed so that a shorter alias inside them does not fire. Value = region or "" */
    private static final Map<String, String> BLOCKERS = Map.ofEntries(
            Map.entry("Latin America", "latin-america"), Map.entry("Latin American", "latin-america"),
            Map.entry("South America", "latin-america"), Map.entry("South American", "latin-america"),
            Map.entry("Central America", "latin-america"), Map.entry("North America", ""),
            Map.entry("Middle East", "middle-east"), Map.entry("Middle Eastern", "middle-east"),
            Map.entry("Indian Ocean", ""), Map.entry("New Jersey", "US"), Map.entry("New Mexico", "US"),
            Map.entry("New England", "US"), Map.entry("Native American", "US"), Map.entry("Asian American", "US"),
            Map.entry("European Union", "europe"), Map.entry("EU", "europe"), Map.entry("Europe", "europe"),
            Map.entry("European", "europe"), Map.entry("Eurozone", "europe"), Map.entry("NATO", ""),
            Map.entry("Africa", "africa"), Map.entry("African", "africa"), Map.entry("Sub-Saharan", "africa"),
            Map.entry("Asia", "asia-pacific"), Map.entry("Asian", "asia-pacific"), Map.entry("Asia-Pacific", "asia-pacific"),
            Map.entry("Pacific", "asia-pacific"), Map.entry("Gulf states", "middle-east"), Map.entry("Arab", "middle-east"),
            Map.entry("Caribbean", "latin-america"), Map.entry("Indian Premier League", "IN"),
            Map.entry("Washington Post", ""), Map.entry("New York Times", ""), Map.entry("Jordan Peterson", ""),
            Map.entry("Michael Jordan", ""), Map.entry("Paris Hilton", ""), Map.entry("Chad Smith", ""));

    private final List<Country> countries;
    private final Map<String, Country> byIso;
    private final Map<String, String> aliasToIso = new HashMap<>();
    private final Pattern pattern;
    private final Set<String> geoTokens = new HashSet<>();

    public CountryGazetteer() {
        this.countries = load();
        this.byIso = countries.stream().collect(Collectors.toMap(Country::iso2, c -> c, (a, b) -> a, LinkedHashMap::new));
        for (Country c : countries) {
            for (String a : c.aliases()) aliasToIso.putIfAbsent(a, c.iso2());
        }
        for (String a : aliasToIso.keySet()) geoTokens.addAll(com.whatsnewpeeps.text.TextUtils.tokens(a));
        List<String> all = new ArrayList<>(aliasToIso.keySet());
        all.addAll(BLOCKERS.keySet());
        all.sort(Comparator.comparingInt(String::length).reversed());
        String alternation = all.stream().map(Pattern::quote).collect(Collectors.joining("|"));
        this.pattern = Pattern.compile("(?<![\\p{L}\\p{N}])(" + alternation + ")(?![\\p{L}\\p{N}])");
    }

    private static List<Country> load() {
        try (InputStream in = new ClassPathResource("geo/countries.json").getInputStream()) {
            return new ObjectMapper().readValue(in, new TypeReference<List<Country>>() {});
        } catch (IOException e) {
            throw new IllegalStateException("Cannot load country gazetteer", e);
        }
    }

    public List<Country> all() { return countries; }

    /** Lower-cased words that appear in any place alias; used to ignore pure geography when comparing stories. */
    public Set<String> geoTokens() { return geoTokens; }

    public Optional<Country> byIso(String iso2) {
        return iso2 == null ? Optional.empty() : Optional.ofNullable(byIso.get(iso2.toUpperCase(Locale.ROOT)));
    }

    public boolean isValidIso(String iso2) { return iso2 != null && byIso.containsKey(iso2.toUpperCase(Locale.ROOT)); }

    /** Region slug used for navigation (canada / united-states / india / europe / …). */
    public String navRegionOf(String iso2) {
        if (iso2 == null) return null;
        return switch (iso2) {
            case "CA" -> "canada";
            case "US" -> "united-states";
            case "IN" -> "india";
            default -> byIso(iso2).map(Country::region).orElse(null);
        };
    }

    /** ISO codes making up a navigation region. */
    public List<String> countriesInRegion(String regionSlug) {
        return switch (regionSlug) {
            case "canada" -> List.of("CA");
            case "united-states" -> List.of("US");
            case "india" -> List.of("IN");
            default -> countries.stream().filter(c -> regionSlug.equals(c.region())).map(Country::iso2).toList();
        };
    }

    /** Returns the ISO code if the whole phrase is a known alias (used by search). */
    private final java.util.concurrent.ConcurrentHashMap<String, Optional<String>> phraseCache = new java.util.concurrent.ConcurrentHashMap<>();

    public Optional<String> isoForPhrase(String phrase) {
        if (phrase == null) return Optional.empty();
        if (phraseCache.size() > 50_000) phraseCache.clear();
        return phraseCache.computeIfAbsent(phrase, this::lookupPhrase);
    }

    private Optional<String> lookupPhrase(String phrase) {
        String p = phrase.trim();
        String iso = aliasToIso.get(p);
        if (iso == null) {
            for (Country c : countries) {
                if (c.name().equalsIgnoreCase(p) || c.iso2().equalsIgnoreCase(p) && p.length() == 2 && p.equals(p.toUpperCase())) {
                    return Optional.of(c.iso2());
                }
                for (String a : c.aliases()) if (a.equalsIgnoreCase(p) && a.length() > 3) return Optional.of(c.iso2());
            }
        }
        return Optional.ofNullable(iso);
    }

    public record GeoResult(List<String> countries, String primary, String region) {
        public static GeoResult empty() { return new GeoResult(List.of(), null, null); }
    }

    /** Detect mentioned countries; title mentions weigh 3x more than description mentions. */
    public GeoResult analyze(String title, String description) {
        Map<String, Double> scores = new LinkedHashMap<>();
        Map<String, Double> regionScores = new HashMap<>();
        scan(title, 3.0, scores, regionScores);
        scan(description, 1.0, scores, regionScores);
        if (scores.isEmpty()) {
            String region = regionScores.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null);
            return new GeoResult(List.of(), null, region);
        }
        List<String> ordered = scores.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .map(Map.Entry::getKey).toList();
        String primary = ordered.get(0);
        return new GeoResult(ordered, primary, navRegionOf(primary));
    }

    private void scan(String text, double weight, Map<String, Double> scores, Map<String, Double> regionScores) {
        if (text == null || text.isBlank()) return;
        Matcher m = pattern.matcher(text);
        while (m.find()) {
            String hit = m.group(1);
            String iso = aliasToIso.get(hit);
            if (iso == null) {
                String blocker = BLOCKERS.get(hit);
                if (blocker == null || blocker.isEmpty()) continue;
                if (blocker.length() == 2) iso = blocker;
                else { regionScores.merge(blocker, weight, Double::sum); continue; }
            }
            scores.merge(iso, weight, Double::sum);
        }
    }
}
