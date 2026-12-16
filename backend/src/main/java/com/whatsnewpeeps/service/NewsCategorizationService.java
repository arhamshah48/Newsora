package com.whatsnewpeeps.service;

import com.whatsnewpeeps.text.TextUtils;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Rule-based classification used for every article at ingestion time. When the LLM is configured,
 * story-level AI classification refines these results (see NewsSummarizationService).
 */
@Service
public class NewsCategorizationService {

    static final Map<String, List<String>> KEYWORDS = new LinkedHashMap<>();
    static {
        KEYWORDS.put("world", List.of("war", "conflict", "ceasefire", "truce", "troops", "military", "diplomat", "diplomatic", "diplomacy",
                "united nations", "un security council", "nato", "sanctions", "refugees", "refugee", "border", "invasion", "missile",
                "missiles", "airstrike", "airstrikes", "air strike", "drone strike", "summit", "embassy", "coup", "hostages", "hostage",
                "peace talks", "humanitarian", "foreign minister", "insurgents", "militants", "rebels", "genocide", "occupation"));
        KEYWORDS.put("politics", List.of("election", "elections", "vote", "voters", "voting", "parliament", "senate", "congress",
                "prime minister", "president", "presidential", "government", "opposition", "campaign", "legislation", "lawmakers",
                "referendum", "coalition", "cabinet", "supreme court", "ballot", "democrats", "republicans", "democratic party",
                "republican party", "labour", "conservatives", "tories", "mps", "mp", "impeachment", "governor", "minister",
                "chancellor", "bjp", "congress party", "polls", "white house", "policy", "senator", "trump", "liberals", "ndp"));
        KEYWORDS.put("business", List.of("market", "markets", "stocks", "stock", "shares", "economy", "economic", "inflation",
                "interest rate", "interest rates", "central bank", "federal reserve", "gdp", "earnings", "profit", "profits",
                "revenue", "ceo", "merger", "acquisition", "takeover", "trade", "tariff", "tariffs", "bank", "banks", "investors",
                "oil prices", "ipo", "layoffs", "jobs report", "unemployment", "recession", "currency", "bitcoin", "crypto",
                "wall street", "dow", "nasdaq", "s&p 500", "sensex", "nifty", "rupee", "dollar", "budget", "deficit", "retail",
                "mortgage", "housing market", "bonds", "shareholders", "quarterly"));
        KEYWORDS.put("technology", List.of("tech", "technology", "smartphone", "iphone", "android", "apple", "google", "microsoft",
                "meta", "amazon", "software", "app", "apps", "chip", "chips", "chipmaker", "semiconductor", "semiconductors", "nvidia",
                "gadget", "internet", "social media", "tiktok", "robot", "robots", "robotics", "quantum", "tesla", "elon musk",
                "x.com", "instagram", "youtube", "silicon valley", "data centre", "data center", "broadband", "5g", "startup", "startups"));
        KEYWORDS.put("ai", List.of("artificial intelligence", "chatbot", "chatbots", "chatgpt", "openai", "anthropic",
                "claude", "gemini", "llm", "large language model", "machine learning", "generative", "deepfake", "deepfakes", "copilot",
                "ai model", "ai models", "agi", "neural network"));
        KEYWORDS.put("cybersecurity", List.of("cyber", "cyberattack", "cyber attack", "cyberattacks", "hack", "hacked", "hackers",
                "hacking", "ransomware", "malware", "data breach", "breach", "vulnerability", "vulnerabilities", "phishing", "exploit",
                "zero-day", "zero day", "ddos", "spyware", "botnet", "cve", "infostealer", "cybersecurity", "cybercrime", "patch tuesday",
                "backdoor", "threat actors", "leaked data"));
        KEYWORDS.put("science", List.of("scientists", "scientist", "study", "research", "researchers", "space", "nasa", "esa",
                "rocket", "astronaut", "astronauts", "telescope", "planet", "moon", "mars", "asteroid", "physics", "fossil", "fossils",
                "species", "discovery", "spacex", "orbit", "genome", "dinosaur", "galaxy", "black hole", "isro", "satellite", "comet",
                "archaeologists", "evolution", "lunar"));
        KEYWORDS.put("health", List.of("health", "hospital", "hospitals", "disease", "virus", "vaccine", "vaccines", "outbreak",
                "cancer", "covid", "doctors", "nhs", "patients", "medical", "drug", "drugs", "mental health", "world health organization",
                "pandemic", "measles", "mpox", "obesity", "dementia", "diabetes", "bird flu", "flu", "infection", "medicine",
                "nurses", "surgery", "fda", "cdc", "alzheimer's", "heart disease"));
        KEYWORDS.put("sports", List.of("football", "soccer", "cricket", "tennis", "nba", "nfl", "nhl", "mlb", "olympics", "olympic",
                "world cup", "premier league", "champions league", "match", "tournament", "championship", "coach", "striker",
                "grand prix", "f1", "formula 1", "formula one", "rugby", "golf", "cup final", "wicket", "ipl", "test match",
                "wimbledon", "super bowl", "la liga", "serie a", "bundesliga", "playoffs", "medal", "athlete", "athletes", "boxing",
                "ufc", "goalkeeper", "midfielder", "manager sacked", "transfer", "innings", "batsman", "bowler", "stanley cup"));
        KEYWORDS.put("entertainment", List.of("film", "films", "movie", "movies", "box office", "actor", "actress", "singer", "album",
                "music", "tv", "television", "series", "netflix", "hollywood", "bollywood", "oscars", "oscar", "grammy", "grammys",
                "celebrity", "concert", "streaming", "rapper", "festival", "broadway", "emmy",
                "emmys", "disney", "box-office", "documentary", "comedian", "theatre", "theater", "novelist", "box set", "tv show"));
        KEYWORDS.put("environment", List.of("climate", "climate change", "emissions", "carbon", "warming", "global warming",
                "wildfire", "wildfires", "flood", "floods", "flooding", "hurricane", "cyclone", "typhoon", "drought", "heatwave",
                "heat wave", "storm", "earthquake", "tsunami", "volcano", "eruption", "pollution", "renewable", "renewables",
                "solar", "wind farm", "biodiversity", "deforestation", "cop30", "cop31", "net zero", "fossil fuels", "glacier",
                "sea level", "extreme weather", "conservation", "wildlife", "landslide", "monsoon", "tornado", "blizzard"));
        KEYWORDS.put("travel", List.of("travel", "tourism", "tourists", "tourist", "airline", "airlines", "airport", "airports",
                "flights", "flight", "destination", "destinations", "hotel", "hotels", "holiday", "holidays", "vacation", "visa",
                "visas", "cruise", "passport", "backpacking", "itinerary", "resort"));
        KEYWORDS.put("lifestyle", List.of("food", "recipe", "recipes", "fashion", "wellness", "relationships", "dating", "garden",
                "gardening", "parenting", "diet", "beauty", "style", "cooking", "restaurant", "wine", "fitness", "skincare",
                "interiors", "home decor", "sleep", "yoga"));
        KEYWORDS.put("education", List.of("school", "schools", "university", "universities", "students", "student", "teachers",
                "teacher", "exam", "exams", "education", "campus", "college", "colleges", "tuition", "curriculum", "pupils",
                "graduates", "scholarship", "ofsted", "classroom", "neet", "jee"));
    }

    private static final List<String> SEVERITY = List.of("killed", "dead", "deaths", "death toll", "dies", "war", "attack",
            "attacks", "explosion", "blast", "earthquake", "tsunami", "hurricane", "cyclone", "typhoon", "ceasefire", "coup",
            "invasion", "missile", "crash", "shooting", "evacuate", "evacuated", "evacuation", "emergency", "pandemic", "outbreak",
            "assassination", "assassinated", "resigns", "resignation", "collapse", "sanctions", "nuclear", "massacre", "hostages",
            "state of emergency", "martial law", "election results", "wins election", "declared winner", "impeached", "arrested");

    private static final Map<String, Pattern> PATTERNS = new HashMap<>();
    private static final Pattern SEVERITY_PATTERN;
    private static final Pattern BARE_AI = Pattern.compile("(?<![\\p{L}\\p{N}])(?:AI|A\\.I\\.)(?![\\p{L}\\p{N}])");
    static {
        KEYWORDS.forEach((cat, words) -> PATTERNS.put(cat, wordPattern(words)));
        SEVERITY_PATTERN = wordPattern(SEVERITY);
    }

    private static Pattern wordPattern(List<String> words) {
        String alt = words.stream().sorted(Comparator.comparingInt(String::length).reversed())
                .map(Pattern::quote).collect(Collectors.joining("|"));
        return Pattern.compile("(?<![\\p{L}\\p{N}])(?:" + alt + ")(?![\\p{L}\\p{N}])");
    }

    public record Classification(String primary, List<String> categories) {}

    /**
     * @param categoryHint the feed's category (e.g. a publisher's "technology" feed), may be null
     */
    public Classification classify(String title, String description, String categoryHint, int countryCount) {
        String t = title == null ? "" : title.toLowerCase(Locale.ROOT);
        String d = description == null ? "" : description.toLowerCase(Locale.ROOT);
        Map<String, Double> scores = new HashMap<>();
        for (var e : PATTERNS.entrySet()) {
            double s = 2.0 * count(e.getValue(), t) + 1.0 * count(e.getValue(), d);
            if (s > 0) scores.put(e.getKey(), s);
        }
        // The bare acronym is matched case-sensitively so names like "Ai Weiwei" are not mistaken for AI news.
        double bareAi = 2.0 * count(BARE_AI, title == null ? "" : title) + count(BARE_AI, description == null ? "" : description);
        if (bareAi > 0) scores.merge("ai", bareAi, Double::sum);
        if (categoryHint != null) scores.merge(categoryHint, 3.0, Double::sum);
        if (scores.isEmpty()) {
            return new Classification("world", List.of("world"));
        }
        double max = scores.values().stream().mapToDouble(Double::doubleValue).max().orElse(0);
        String primary = scores.entrySet().stream().max(Map.Entry.<String, Double>comparingByValue()
                .thenComparing(e -> e.getKey().equals(categoryHint) ? 1 : 0)).get().getKey();
        LinkedHashSet<String> cats = new LinkedHashSet<>();
        cats.add(primary);
        scores.entrySet().stream()
                .filter(e -> !e.getKey().equals(primary) && e.getValue() >= 2.0 && e.getValue() >= max * 0.4)
                .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
                .limit(3)
                .forEach(e -> cats.add(e.getKey()));
        if (cats.contains("ai") || cats.contains("cybersecurity")) cats.add("technology");
        return new Classification(primary, new ArrayList<>(cats));
    }

    /** 0..1 indicator of how consequential the reported events are (deaths, war, disasters...). */
    public double severity(String title, String description) {
        String text = ((title == null ? "" : title) + " " + (description == null ? "" : description)).toLowerCase(Locale.ROOT);
        return Math.min(1.0, count(SEVERITY_PATTERN, text) * 0.35);
    }

    private static int count(Pattern p, String text) {
        int n = 0;
        Matcher m = p.matcher(text);
        while (m.find()) n++;
        return n;
    }

    private static final Pattern PROPER = Pattern.compile(
            "(?<![\\p{L}\\p{N}])((?:\\p{Lu}[\\p{L}'’.\\-]*[\\p{L}]|\\p{Lu}{2,6})(?:\\s+(?:of|de|del|la|al|el|bin|von|van|for|and)?\\s*(?:\\p{Lu}[\\p{L}'’\\-]*[\\p{L}]|\\p{Lu}{2,6})){0,3})");
    private static final Set<String> NOT_ENTITIES = Set.of("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
            "Sunday", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
            "November", "December", "Live", "Watch", "Breaking", "Update", "Updates", "Opinion", "Analysis", "Video", "Photos",
            "Mr", "Mrs", "Ms", "Dr", "Sir", "Read", "More", "BBC", "CNN", "NPR", "CBC", "AP", "Reuters", "The Guardian",
            "The New York Times", "The Hindu", "Al Jazeera", "Here", "Why", "How", "What", "When", "Who", "New", "First",
            "After", "Before", "Inside", "Explainer", "Review", "Exclusive", "Report", "Today", "Daily", "Weekly", "PM", "UTC",
            "EST", "GMT", "Newsletter", "Podcast", "Quiz", "Recap", "Highlights", "Free", "Plus", "Our", "Your", "Is", "Are");

    /** Named-entity-ish phrases (capitalised sequences, acronyms). Title-case headlines are skipped to avoid noise. */
    public List<String> extractEntities(String title, String description) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        if (title != null && !isTitleCase(title)) collect(title, out);
        if (description != null) collect(description, out);
        return out.stream().limit(10).toList();
    }

    private static void collect(String text, Set<String> out) {
        for (String sentence : TextUtils.sentences(text)) {
            Matcher m = PROPER.matcher(sentence);
            while (m.find()) {
                String phrase = m.group(1).trim().replaceAll("['’]s$", "").replaceAll("[.\\-]+$", "");
                // Drop a leading capitalised function word ("The European Central Bank" -> "European Central Bank").
                int sp = phrase.indexOf(' ');
                if (sp > 0 && TextUtils.STOPWORDS.contains(phrase.substring(0, sp).toLowerCase(Locale.ROOT))) {
                    phrase = phrase.substring(sp + 1).trim();
                }
                boolean sentenceStart = m.start(1) == 0 || sentence.substring(0, m.start(1)).isBlank()
                        || sentence.substring(0, m.start(1)).matches("^[\"'‘“(\\s]+$");
                if (phrase.length() < 2 || NOT_ENTITIES.contains(phrase)) continue;
                if (sentenceStart && !phrase.contains(" ") && !phrase.equals(phrase.toUpperCase(Locale.ROOT))
                        && TextUtils.STOPWORDS.contains(phrase.toLowerCase(Locale.ROOT))) continue;
                if (sentenceStart && !phrase.contains(" ") && phrase.length() < 4) continue;
                if (TextUtils.STOPWORDS.contains(phrase.toLowerCase(Locale.ROOT))) continue;
                out.add(phrase);
            }
        }
    }

    static boolean isTitleCase(String title) {
        String[] words = title.split("\\s+");
        int caps = 0, eligible = 0;
        for (String w : words) {
            if (w.length() < 4) continue;
            eligible++;
            if (Character.isUpperCase(w.codePointAt(0))) caps++;
        }
        return eligible >= 3 && caps >= eligible * 0.75;
    }
}
