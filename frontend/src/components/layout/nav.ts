import {
  Home, Newspaper, Zap, Globe2, Clock, TrendingUp, Landmark, Briefcase, Cpu, Bot, ShieldCheck, FlaskConical,
  HeartPulse, Trophy, Clapperboard, Leaf, Plane, Coffee, GraduationCap, Bookmark, Settings, MapPin, Earth, Radar, Mail,
} from "lucide-react";

export const MAIN_NAV = [
  { href: "/", label: "Live Map & Alerts", icon: Radar },
  { href: "/briefing", label: "Daily Briefing", icon: Mail },
  { href: "/news", label: "News", icon: Home },
  { href: "/top", label: "Top Stories", icon: Newspaper },
  { href: "/breaking", label: "Breaking News", icon: Zap },
  { href: "/explore", label: "Explore World", icon: Globe2 },
  { href: "/latest", label: "Latest News", icon: Clock },
  { href: "/trending", label: "Trending", icon: TrendingUp },
];

export const CATEGORY_NAV = [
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

export const REGION_NAV = [
  { href: "/region/canada", label: "Canada", icon: MapPin },
  { href: "/region/united-states", label: "United States", icon: MapPin },
  { href: "/region/india", label: "India", icon: MapPin },
  { href: "/region/europe", label: "Europe", icon: MapPin },
  { href: "/region/middle-east", label: "Middle East", icon: MapPin },
  { href: "/region/asia-pacific", label: "Asia-Pacific", icon: MapPin },
  { href: "/region/africa", label: "Africa", icon: MapPin },
  { href: "/region/latin-america", label: "Latin America", icon: MapPin },
];

export const EXTRA_NAV = [
  { href: "/saved", label: "Saved Stories", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];
