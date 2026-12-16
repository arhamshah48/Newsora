import { STOPWORDS, reEscape, sentences } from "./text";

export const KEYWORDS: Record<string, string[]> = {
  world: ["war", "conflict", "ceasefire", "truce", "troops", "military", "diplomat", "diplomatic", "diplomacy", "united nations", "un security council", "nato", "sanctions", "refugees", "refugee", "border", "invasion", "missile", "missiles", "airstrike", "airstrikes", "air strike", "drone strike", "summit", "embassy", "coup", "hostages", "hostage", "peace talks", "humanitarian", "foreign minister", "insurgents", "militants", "rebels", "genocide", "occupation"],
  politics: ["election", "elections", "vote", "voters", "voting", "parliament", "senate", "congress", "prime minister", "president", "presidential", "government", "opposition", "campaign", "legislation", "lawmakers", "referendum", "coalition", "cabinet", "supreme court", "ballot", "democrats", "republicans", "democratic party", "republican party", "labour", "conservatives", "tories", "mps", "mp", "impeachment", "governor", "minister", "chancellor", "bjp", "congress party", "polls", "white house", "policy", "senator", "trump", "liberals", "ndp"],
  business: ["market", "markets", "stocks", "stock", "shares", "economy", "economic", "inflation", "interest rate", "interest rates", "central bank", "federal reserve", "gdp", "earnings", "profit", "profits", "revenue", "ceo", "merger", "acquisition", "takeover", "trade", "tariff", "tariffs", "bank", "banks", "investors", "oil prices", "ipo", "layoffs", "jobs report", "unemployment", "recession", "currency", "bitcoin", "crypto", "wall street", "dow", "nasdaq", "s&p 500", "sensex", "nifty", "rupee", "dollar", "budget", "deficit", "retail", "mortgage", "housing market", "bonds", "shareholders", "quarterly"],
  technology: ["tech", "technology", "smartphone", "iphone", "android", "apple", "google", "microsoft", "meta", "amazon", "software", "app", "apps", "chip", "chips", "chipmaker", "semiconductor", "semiconductors", "nvidia", "gadget", "internet", "social media", "tiktok", "robot", "robots", "robotics", "quantum", "tesla", "elon musk", "x.com", "instagram", "youtube", "silicon valley", "data centre", "data center", "broadband", "5g", "startup", "startups"],
  ai: ["artificial intelligence", "chatbot", "chatbots", "chatgpt", "openai", "anthropic", "claude", "gemini", "llm", "large language model", "machine learning", "generative", "deepfake", "deepfakes", "copilot", "ai model", "ai models", "agi", "neural network"],
  cybersecurity: ["cyber", "cyberattack", "cyber attack", "cyberattacks", "hack", "hacked", "hackers", "hacking", "ransomware", "malware", "data breach", "breach", "vulnerability", "vulnerabilities", "phishing", "exploit", "zero-day", "zero day", "ddos", "spyware", "botnet", "cve", "infostealer", "cybersecurity", "cybercrime", "patch tuesday", "backdoor", "threat actors", "leaked data"],
  science: ["scientists", "scientist", "study", "research", "researchers", "space", "nasa", "esa", "rocket", "astronaut", "astronauts", "telescope", "planet", "moon", "mars", "asteroid", "physics", "fossil", "fossils", "species", "discovery", "spacex", "orbit", "genome", "dinosaur", "galaxy", "black hole", "isro", "satellite", "comet", "archaeologists", "evolution", "lunar"],
  health: ["health", "hospital", "hospitals", "disease", "virus", "vaccine", "vaccines", "outbreak", "cancer", "covid", "doctors", "nhs", "patients", "medical", "drug", "drugs", "mental health", "world health organization", "pandemic", "measles", "mpox", "obesity", "dementia", "diabetes", "bird flu", "flu", "infection", "medicine", "nurses", "surgery", "fda", "cdc", "alzheimer's", "heart disease"],
  sports: ["football", "soccer", "cricket", "tennis", "nba", "nfl", "nhl", "mlb", "olympics", "olympic", "world cup", "premier league", "champions league", "match", "tournament", "championship", "coach", "striker", "grand prix", "f1", "formula 1", "formula one", "rugby", "golf", "cup final", "wicket", "ipl", "test match", "wimbledon", "super bowl", "la liga", "serie a", "bundesliga", "playoffs", "medal", "athlete", "athletes", "boxing", "ufc", "goalkeeper", "midfielder", "manager sacked", "transfer", "innings", "batsman", "bowler", "stanley cup"],
  entertainment: ["film", "films", "movie", "movies", "box office", "actor", "actress", "singer", "album", "music", "tv", "television", "series", "netflix", "hollywood", "bollywood", "oscars", "oscar", "grammy", "grammys", "celebrity", "concert", "streaming", "rapper", "festival", "broadway", "emmy", "emmys", "disney", "box-office", "documentary", "comedian", "theatre", "theater", "novelist", "box set", "tv show"],
  environment: ["climate", "climate change", "emissions", "carbon", "warming", "global warming", "wildfire", "wildfires", "flood", "floods", "flooding", "hurricane", "cyclone", "typhoon", "drought", "heatwave", "heat wave", "storm", "earthquake", "tsunami", "volcano", "eruption", "pollution", "renewable", "renewables", "solar", "wind farm", "biodiversity", "deforestation", "cop30", "cop31", "net zero", "fossil fuels", "glacier", "sea level", "extreme weather", "conservation", "wildlife", "landslide", "monsoon", "tornado", "blizzard"],
  travel: ["travel", "tourism", "tourists", "tourist", "airline", "airlines", "airport", "airports", "flights", "flight", "destination", "destinations", "hotel", "hotels", "holiday", "holidays", "vacation", "visa", "visas", "cruise", "passport", "backpacking", "itinerary", "resort"],
  lifestyle: ["food", "recipe", "recipes", "fashion", "wellness", "relationships", "dating", "garden", "gardening", "parenting", "diet", "beauty", "style", "cooking", "restaurant", "wine", "fitness", "skincare", "interiors", "home decor", "sleep", "yoga"],
  education: ["school", "schools", "university", "universities", "students", "student", "teachers", "teacher", "exam", "exams", "education", "campus", "college", "colleges", "tuition", "curriculum", "pupils", "graduates", "scholarship", "ofsted", "classroom", "neet", "jee"],
};

const SEVERITY = ["killed", "dead", "deaths", "death toll", "dies", "war", "attack", "attacks", "explosion", "blast", "earthquake", "tsunami", "hurricane", "cyclone", "typhoon", "ceasefire", "coup", "invasion", "missile", "crash", "shooting", "evacuate", "evacuated", "evacuation", "emergency", "pandemic", "outbreak", "assassination", "assassinated", "resigns", "resignation", "collapse", "sanctions", "nuclear", "massacre", "hostages", "state of emergency", "martial law", "election results", "wins election", "declared winner", "impeached", "arrested"];

const NOT_ENTITIES = new Set(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "Live", "Watch", "Breaking", "Update", "Updates", "Opinion", "Analysis", "Video", "Photos", "Mr", "Mrs", "Ms", "Dr", "Sir", "Read", "More", "BBC", "CNN", "NPR", "CBC", "AP", "Reuters", "The Guardian", "The New York Times", "The Hindu", "Al Jazeera", "Here", "Why", "How", "What", "When", "Who", "New", "First", "After", "Before", "Inside", "Explainer", "Review", "Exclusive", "Report", "Today", "Daily", "Weekly", "PM", "UTC", "EST", "GMT", "Newsletter", "Podcast", "Quiz", "Recap", "Highlights", "Free", "Plus", "Our", "Your", "Is", "Are"]);

function wordPattern(words: string[]) {
  const alt = [...words].sort((a, b) => b.length - a.length).map(reEscape).join("|");
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alt})(?![\\p{L}\\p{N}])`, "gu");
}
const PATTERNS = Object.fromEntries(Object.entries(KEYWORDS).map(([k, v]) => [k, wordPattern(v)]));
const SEVERITY_PATTERN = wordPattern(SEVERITY);
/** The bare acronym is matched case-sensitively so names like "Ai Weiwei" are not mistaken for AI news. */
const BARE_AI = /(?<![\p{L}\p{N}])(?:AI|A\.I\.)(?![\p{L}\p{N}])/gu;
const count = (p: RegExp, text: string) => (text.match(p) ?? []).length;

export const CATEGORY_SLUGS = Object.keys(KEYWORDS);

export interface Classification { primary: string; categories: string[] }

/** Rule-based classification for every article; story-level AI classification refines it when enabled. */
export function classify(title: string | null, description: string | null, categoryHint: string | null): Classification {
  const t = (title ?? "").toLowerCase();
  const d = (description ?? "").toLowerCase();
  const scores = new Map<string, number>();
  for (const [cat, p] of Object.entries(PATTERNS)) {
    const s = 2 * count(p, t) + count(p, d);
    if (s > 0) scores.set(cat, s);
  }
  const bareAi = 2 * count(BARE_AI, title ?? "") + count(BARE_AI, description ?? "");
  if (bareAi > 0) scores.set("ai", (scores.get("ai") ?? 0) + bareAi);
  if (categoryHint) scores.set(categoryHint, (scores.get(categoryHint) ?? 0) + 3);
  if (scores.size === 0) return { primary: "world", categories: ["world"] };
  const max = Math.max(...scores.values());
  let primary = "";
  let best = -1;
  for (const [k, v] of scores) {
    if (v > best || (v === best && k === categoryHint)) { best = v; primary = k; }
  }
  const cats = new Set([primary]);
  [...scores.entries()].filter(([k, v]) => k !== primary && v >= 2 && v >= max * 0.4)
    .sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([k]) => cats.add(k));
  if (cats.has("ai") || cats.has("cybersecurity")) cats.add("technology");
  return { primary, categories: [...cats] };
}

/** 0..1 indicator of how consequential the reported events are (deaths, war, disasters…). */
export function severity(title: string | null, description: string | null): number {
  const text = `${title ?? ""} ${description ?? ""}`.toLowerCase();
  return Math.min(1, count(SEVERITY_PATTERN, text) * 0.35);
}

const PROPER = /(?<![\p{L}\p{N}])((?:\p{Lu}[\p{L}'’.\-]*[\p{L}]|\p{Lu}{2,6})(?:\s+(?:of|de|del|la|al|el|bin|von|van|for|and)?\s*(?:\p{Lu}[\p{L}'’\-]*[\p{L}]|\p{Lu}{2,6})){0,3})/gu;

export function isTitleCase(title: string): boolean {
  let caps = 0, eligible = 0;
  for (const w of title.split(/\s+/)) {
    if (w.length < 4) continue;
    eligible++;
    if (/^\p{Lu}/u.test(w)) caps++;
  }
  return eligible >= 3 && caps >= eligible * 0.75;
}

function collect(text: string, out: Set<string>) {
  for (const sentence of sentences(text)) {
    for (const m of sentence.matchAll(PROPER)) {
      let phrase = m[1].trim().replace(/['’]s$/, "").replace(/[.\-]+$/, "");
      const sp = phrase.indexOf(" ");
      if (sp > 0 && STOPWORDS.has(phrase.substring(0, sp).toLowerCase())) phrase = phrase.substring(sp + 1).trim();
      const before = sentence.substring(0, m.index ?? 0);
      const sentenceStart = (m.index ?? 0) === 0 || !before.trim() || /^["'‘“(\s]+$/.test(before);
      if (phrase.length < 2 || NOT_ENTITIES.has(phrase)) continue;
      if (sentenceStart && !phrase.includes(" ") && phrase !== phrase.toUpperCase() && STOPWORDS.has(phrase.toLowerCase())) continue;
      if (sentenceStart && !phrase.includes(" ") && phrase.length < 4) continue;
      if (STOPWORDS.has(phrase.toLowerCase())) continue;
      out.add(phrase);
    }
  }
}

/** Named-entity-like phrases (capitalised sequences, acronyms). Title-case headlines are skipped to avoid noise. */
export function extractEntities(title: string | null, description: string | null): string[] {
  const out = new Set<string>();
  if (title && !isTitleCase(title)) collect(title, out);
  if (description) collect(description, out);
  return [...out].slice(0, 10);
}
