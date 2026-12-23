/*
 * Plain-language details for an incident popup, built only from what the official feed published: the call type,
 * place, times, size, status. Nothing is guessed about the particular incident; the "meaning" lines explain what
 * that kind of call or status generally means.
 */
import type { Incident } from "./types";

export interface IncidentFact { label: string; value: string }
export interface IncidentDetails {
  /** One or two sentences: what was reported, where and when. */
  summary: string | null;
  /** What this type of call, closure or status generally means. */
  meaning: string | null;
  facts: IncidentFact[];
  /** The feed's own text, where the summary doesn't already say it. */
  body: string | null;
  /** A caveat about the data, shown small. */
  note: string | null;
}

// ---------------------------------------------------------------- formatting

export function formatWhen(iso: string | Date, now: Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  if (d.getFullYear() !== now.getFullYear()) opts.year = "numeric";
  return d.toLocaleString("en-CA", opts);
}

export function formatSpan(ms: number): string {
  const min = Math.round(Math.abs(ms) / 60_000);
  if (min < 1) return "under a minute";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const days = Math.round(h / 24);
  if (days < 14) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.4);
  return months < 24 ? `about ${months} months` : `about ${Math.round(months / 12)} years`;
}

const article = (s: string) => (/^[aeiou]/i.test(s) ? "an" : "a");

// ---------------------------------------------------------------- police calls (Toronto Police Service)

/** What each family of call types means, most specific first. */
const POLICE_MEANING: [RegExp, string][] = [
  [/SHOOTING/, "Someone has reportedly been shot. Police and paramedics respond, and the area is often closed off."],
  [/SOUND OF (GUN)?SHOTS/, "Someone heard what sounded like gunshots. Officers check the area; many such calls turn out to be fireworks or vehicles."],
  [/PERSON WITH A GUN/, "A caller reported someone with a gun or what looked like one. Officers respond urgently and may close nearby streets."],
  [/STABBING/, "Someone has reportedly been stabbed. Police and paramedics respond, and the area may be closed off."],
  [/PERSON WITH A KNIFE/, "A caller reported someone with a knife or another edged weapon."],
  [/HOLD ?UP ALARM/, "A business's hold-up alarm went off. Many are false alarms, but police treat them as a possible robbery."],
  [/ROBBERY/, "A theft involving force or a threat of force against a person."],
  [/FAIL TO REMAIN.*INJURY/, "A collision where someone may be hurt and a driver left without stopping."],
  [/FAIL TO REMAIN/, "A collision where a driver left without stopping or sharing their details."],
  [/PERSONAL INJURY COLLISION|PERS.*INJ.*COLL/, "A traffic collision in which someone may be hurt. Expect emergency vehicles and possible lane closures."],
  [/PROPERTY DAMAGE COLLISION|COLLISION/, "A traffic collision with damage to vehicles or property and no injuries reported in the call."],
  [/IMPAIRED/, "A caller reported a driver who may be impaired by alcohol or drugs."],
  [/ASSAULT IN PROGRESS/, "Someone is reportedly being attacked right now."],
  [/ASSAULT JUST OCCURRED/, "Someone was reportedly attacked moments before the call."],
  [/ASSAULT/, "Someone reported being attacked or threatened with force."],
  [/FIGHT/, "A fight between two or more people was reported."],
  [/BREAK & ENTER IN PROGRESS/, "Someone is reportedly breaking into a home or building right now."],
  [/BREAK & ENTER JUST OCCURRED/, "A break-in was discovered or happened moments before the call."],
  [/ATTEMPT BREAK & ENTER/, "Someone reportedly tried to break into a home or building."],
  [/BREAK & ENTER/, "A break-in to a home, business or other building was reported."],
  [/THEFT OF VEHICLE/, "A vehicle was reported stolen."],
  [/THEFT FROM AUTO/, "Items were reported stolen from a vehicle."],
  [/THEFT IN PROGRESS/, "A theft is reportedly happening right now, such as shoplifting."],
  [/THEFT JUST OCCURRED/, "A theft was reported moments after it happened."],
  [/THEFT/, "A theft of property was reported."],
  [/FRAUD/, "A fraud or scam was reported, such as a false payment or identity theft."],
  [/ARSON/, "A fire that may have been set on purpose."],
  [/NATURAL GAS LEAK/, "A natural gas leak was reported. The area may be cleared and the utility called in."],
  [/SEE FIRE DEPT|ASSIST FIRE|^FIRE$|FIRE ALARM/, "Police are helping Toronto Fire Services at a fire or fire alarm."],
  [/SEE AMBULANCE|ASSIST AMBULANCE/, "Police were asked to attend alongside paramedics, usually for a medical emergency."],
  [/MISSING VULNERABLE/, "A person thought to be at risk, for example because of age or health, has been reported missing."],
  [/MISSING (CHILD|JUVENILE)(?! LOCATED)/, "A child has been reported missing."],
  [/MISSING ELDERLY/, "An older person has been reported missing."],
  [/LOCATED|FOUND CHILD/, "A person who had been reported missing, or a lost child, has been found."],
  [/HOLDING LOST ELDERLY/, "Someone is with a lost older person and waiting for police."],
  [/HOLDING ONE WITH TROUBLE|HOLDING/, "Someone, such as store security, is holding a person and waiting for police."],
  [/ESCAPE CUSTODY/, "A person in police custody reportedly got away."],
  [/SUBJECT PURSUIT|PURSUIT/, "Officers are following a person or vehicle."],
  [/DISORDERL/, "Someone is reportedly causing a disturbance, such as being drunk, loud or aggressive in public."],
  [/UNKNOWN TROUBLE/, "A caller needed police, but what was wrong wasn't clear, for example a 911 call that was cut off."],
  [/DISPUTE/, "An argument between people. Officers attend to keep the peace."],
  [/HAZARD/, "Something that could put people at risk, such as debris on a road, a downed wire or a damaged structure."],
  [/TRAFFIC OBSTRUCT|TRAFFIC POINT/, "Something is blocking traffic, or officers are directing traffic here."],
  [/CHECK TRAFFIC SIGNALS/, "Traffic lights here were reported as not working properly. Treat the intersection as an all-way stop."],
  [/TRESPASS/, "Someone is reportedly somewhere they aren't allowed to be."],
  [/PROWLER/, "Someone was seen lurking around a home or building."],
  [/DAMAGE/, "Damage to property, such as vandalism, was reported."],
  [/NOISY PARTY|NOISE/, "A noise complaint, such as a loud party."],
  [/DEMONSTRATION|CROWD CONTROL/, "A protest or large crowd. Officers may manage traffic and expect road closures."],
  [/INDECENT EXPOSURE/, "Someone reportedly exposed themselves in public."],
  [/ANIMAL/, "A complaint about an animal, such as one that is loose, hurt or aggressive."],
  [/INDUSTRIAL ACCIDENT/, "Someone may have been hurt in an accident at a workplace."],
  [/FOUND PROPERTY/, "Someone found property and handed it to police."],
  [/ARREST/, "Officers reported making an arrest here."],
  [/EMERGENCY RUN/, "An urgent police trip, such as escorting an ambulance or carrying blood or organs."],
  [/ASSIST PC/, "An officer asked for help from other officers."],
];

function policeDetails(i: Incident, now: Date): IncidentDetails {
  const call = (i.subtype ?? i.title).toUpperCase();
  const parts = (i.description ?? "").split(" · ");
  const near = parts.find((p) => p.startsWith("Near "))?.slice(5).replace(/\s+-\s+/, " and ") ?? null;
  const division = parts.find((p) => p.startsWith("Division "))?.slice(9) ?? null;
  const when = i.startsAt ?? i.firstSeen;
  const callName = i.title.toLowerCase();
  const summary = `Toronto Police were called ${near ? `near ${near} ` : ""}about ${article(callName)} ${callName}`
    + `${when ? ` at ${formatWhen(when, now)} (${formatSpan(now.getTime() - new Date(when).getTime())} ago)` : ""}.`;
  const facts: IncidentFact[] = [];
  if (when) facts.push({ label: "Call received", value: formatWhen(when, now) });
  if (division) facts.push({ label: "Police division", value: /^\d+$/.test(division) ? `${division} Division` : division });
  facts.push({ label: "Status", value: i.active ? "On the current calls list" : "No longer on the calls list" });
  return {
    summary,
    meaning: POLICE_MEANING.find(([re]) => re.test(call))?.[1] ?? null,
    facts, body: null,
    note: "This is what the caller reported when the call came in. Police haven't confirmed what happened, and the service "
      + "doesn't publish follow-up details for each call.",
  };
}

// ---------------------------------------------------------------- roads

const ROAD_MEANING: [RegExp, string][] = [
  [/closed|closure/i, "The road is closed to through traffic on this stretch; local access may still be allowed. Plan another route."],
  [/lane/i, "Traffic still moves, but with fewer lanes, so expect delays at busy times."],
  [/construction|roadwork/i, "A work zone: lanes, sidewalks or turns may be narrowed or closed while the work goes on."],
  [/road condition|weather/i, "Driving conditions reported by the road authority. Slow down and allow extra time."],
  [/incident|collision/i, "A crash or other incident on the road. Expect delays and emergency vehicles."],
  [/hazard/i, "Something on or near the road may slow traffic or call for care."],
  [/event/i, "A planned event, such as a parade or race, affects traffic here."],
];

function timeline(i: Incident, now: Date, facts: IncidentFact[], startLabel = "Started", endLabel = "Expected to end") {
  const start = i.startsAt ? new Date(i.startsAt) : null, end = i.endsAt ? new Date(i.endsAt) : null;
  if (start) facts.push({ label: start > now ? "Starts" : startLabel, value: formatWhen(start, now) });
  if (end) {
    facts.push({ label: end > now ? endLabel : "Ended", value: formatWhen(end, now) });
    if (end > now && (!start || start <= now)) facts.push({ label: "Time left", value: formatSpan(end.getTime() - now.getTime()) });
  }
  if (start && start <= now && !end) facts.push({ label: "Going on for", value: formatSpan(now.getTime() - start.getTime()) });
}

function roadDetails(i: Incident, now: Date): IncidentDetails {
  const facts: IncidentFact[] = [];
  if (i.subtype) facts.push({ label: "Type", value: i.subtype });
  timeline(i, now, facts);
  return {
    summary: null,
    meaning: ROAD_MEANING.find(([re]) => re.test(`${i.subtype ?? ""} ${i.title}`))?.[1] ?? null,
    facts, body: i.description, note: null,
  };
}

// ---------------------------------------------------------------- wildfires

const FIRE_MEANING: [RegExp, string][] = [
  [/out of control/i, "The fire is spreading, or is likely to spread, beyond its current boundaries."],
  [/being held/i, "With the crews and equipment on it, the fire isn't expected to spread beyond its boundaries, though it isn't contained yet."],
  [/under control/i, "The fire isn't expected to grow. Crews may still be putting out hot spots."],
  [/modified/i, "Fire managers are watching the fire rather than fighting all of it, often because it's remote and helps the forest."],
  [/prescribed/i, "A planned burn set and managed by fire crews to clear fuel and lower the risk of wildfires."],
  [/^out$|extinguished/i, "The fire is out."],
];

function fireDetails(i: Incident, now: Date): IncidentDetails {
  const d = i.description ?? "";
  const facts: IncidentFact[] = [];
  if (i.subtype) facts.push({ label: "Status", value: i.subtype });
  const ha = d.match(/([\d,.]+)\s*ha\b/);
  if (ha) {
    const n = Number(ha[1]!.replace(/,/g, ""));
    facts.push({ label: "Size", value: `${n.toLocaleString("en-CA")} hectares${n >= 100 ? ` (about ${Math.round(n / 100).toLocaleString("en-CA")} km²)` : ""}` });
  }
  const cause = d.match(/Cause:\s*([^.]+)/i)?.[1];
  if (cause) facts.push({ label: "Cause", value: cause.charAt(0).toUpperCase() + cause.slice(1) });
  const num = d.match(/Fire number\s*([\w-]+)/i)?.[1];
  if (num) facts.push({ label: "Fire number", value: num });
  timeline(i, now, facts, "Discovered");
  const rest = d.replace(/^[^.]*\.\s*/, "").replace(/[\d,.]+\s*ha\.?\s*/, "").replace(/Cause:[^.]+\.?\s*/i, "")
    .replace(/Fire number\s*[\w-]+\.?\s*/i, "").trim();
  return {
    summary: null,
    meaning: FIRE_MEANING.find(([re]) => re.test(i.subtype ?? ""))?.[1] ?? null,
    facts, body: rest || null, note: null,
  };
}

// ---------------------------------------------------------------- power, weather, others

function powerDetails(i: Incident, now: Date): IncidentDetails {
  const facts: IncidentFact[] = [];
  const n = i.title.match(/([\d,]+)\s+customer/)?.[1];
  if (n) facts.push({ label: "Customers without power", value: n });
  const cause = i.description?.match(/Cause:\s*([^.]+)/)?.[1];
  if (cause) facts.push({ label: "Cause", value: cause });
  timeline(i, now, facts, "Power out since", "Estimated restoration");
  const status = (i.description ?? "").replace(/Cause:[^.]+\.\s*/, "").replace(/Estimated restoration[^.]*(\.\d+)?[^.]*\.?/, "").trim();
  return {
    summary: null,
    meaning: "A customer is one electricity account, such as a home or a business, so more people than that may be affected. "
      + "Restoration times are the utility's estimate and can change.",
    facts, body: status || null, note: null,
  };
}

const WEATHER_MEANING: [RegExp, string][] = [
  [/warning/i, "A warning means severe weather is happening or about to happen. Take steps to keep yourself and your property safe."],
  [/watch/i, "A watch means conditions are right for severe weather to develop. Stay alert and check for updates."],
  [/advisory/i, "An advisory is for weather that is less severe but could still cause problems."],
  [/statement/i, "A special weather statement flags unusual weather that may need care, or gives early notice of a possible warning."],
];

function weatherDetails(i: Incident, now: Date): IncidentDetails {
  const facts: IncidentFact[] = [];
  if (i.area) facts.push({ label: "Area", value: i.area });
  timeline(i, now, facts, "Issued", "In effect until");
  return {
    summary: null,
    meaning: WEATHER_MEANING.find(([re]) => re.test(i.title))?.[1] ?? null,
    facts, body: i.description, note: null,
  };
}

export function incidentDetails(i: Incident, now = new Date()): IncidentDetails {
  switch (i.kind) {
    case "POLICE": return policeDetails(i, now);
    case "ROAD": return roadDetails(i, now);
    case "FIRE": return fireDetails(i, now);
    case "POWER": return powerDetails(i, now);
    case "WEATHER": return weatherDetails(i, now);
    default: {
      const facts: IncidentFact[] = [];
      timeline(i, now, facts);
      return { summary: null, meaning: null, facts, body: i.description, note: null };
    }
  }
}
