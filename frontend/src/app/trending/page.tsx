import { redirect } from "next/navigation";

/** Trending now lives with Latest. */
export default function TrendingPage() {
  redirect("/latest?view=trending");
}
