import {
  Home, Newspaper, Zap, Globe2, Clock, TrendingUp, Landmark, Briefcase, Cpu, Bot, ShieldCheck, FlaskConical,
  HeartPulse, Trophy, Clapperboard, Leaf, Plane, Coffee, GraduationCap, Bookmark, Settings, MapPin, Earth, Radar, Mail,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** signedIn: shown only to a signed-in user (the page itself also asks for sign-in). */
/** flag: ISO country code; the item shows that country's flag in place of its icon. */
export interface NavItem { href: string; label: string; icon: LucideIcon; signedIn?: boolean; flag?: string }

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Live Map", icon: Radar },
  { href: "/briefing", label: "Daily Briefing", icon: Mail, signedIn: true },
  { href: "/news", label: "News", icon: Home },
  { href: "/top", label: "Top Stories", icon: Newspaper },
  { href: "/breaking", label: "Breaking News", icon: Zap },
  { href: "/explore", label: "Explore World", icon: Globe2 },
  { href: "/latest", label: "Latest News", icon: Clock },
  { href: "/trending", label: "Trending", icon: TrendingUp },
];

export const CATEGORY_NAV: NavItem[] = [
  { href: "/category/world", label: "World", icon: Earth },
  { href: "/category/politics", label: "Politics", icon: Landmark },
  { href: "/category/business", label: "Business & Finance", icon: Briefcase },
  { href: "/category/technology", label: "Technology", icon: Cpu },
  { href: "/category/ai", label: "Artificial Intelligence", icon: Bot },
  { href: "/category/cybersecurity", label: "Cybersecurity", icon: ShieldCheck },
  { href: "/category/science", label: "Science & Space", icon: FlaskConical },
  { href: "/category/health", label: "Health", icon: HeartPulse },
  { href: "/category/sports", label: "Sports", icon: Trophy },
  { href: "/category/entertainment", label: "Entertainment", icon: Clapperboard },
  { href: "/category/environment", label: "Environment & Climate", icon: Leaf },
  { href: "/category/travel", label: "Travel & Tourism", icon: Plane },
  { href: "/category/lifestyle", label: "Lifestyle", icon: Coffee },
  { href: "/category/education", label: "Education", icon: GraduationCap },
];

export const REGION_NAV: NavItem[] = [
  { href: "/region/canada", label: "Canada", icon: MapPin, flag: "CA" },
  { href: "/region/united-states", label: "United States", icon: MapPin, flag: "US" },
  { href: "/region/india", label: "India", icon: MapPin, flag: "IN" },
  { href: "/region/europe", label: "Europe", icon: Globe2 },
  { href: "/region/middle-east", label: "Middle East", icon: Globe2 },
  { href: "/region/asia-pacific", label: "Asia-Pacific", icon: Globe2 },
  { href: "/region/africa", label: "Africa", icon: Globe2 },
  { href: "/region/latin-america", label: "Latin America", icon: Globe2 },
];

export const EXTRA_NAV: NavItem[] = [
  { href: "/saved", label: "Saved Stories", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];
