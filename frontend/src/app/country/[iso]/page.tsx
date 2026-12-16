"use client";

import { use } from "react";
import CountryView from "@/components/pages/CountryView";
import { EmptyState } from "@/components/ui/States";

export default function CountryPage({ params }: { params: Promise<{ iso: string }> }) {
  const { iso } = use(params);
  if (!/^[a-zA-Z]{2}$/.test(iso)) return <EmptyState title="Unknown country">Country pages use two-letter codes, like /country/ca.</EmptyState>;
  return <CountryView iso={iso} />;
}
