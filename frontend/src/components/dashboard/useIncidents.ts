"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { matchAlerts } from "@/lib/alerts";
import { useAlertSettings, useOffices } from "@/lib/officeStore";
import { usePrefs } from "@/lib/storage";

/** Live incidents, refreshed every minute while auto-update is on (and whenever a collection run finishes). */
export function useIncidents(hours = 0) {
  const { prefs } = usePrefs();
  return useQuery({
    queryKey: ["incidents", hours],
    queryFn: ({ signal }) => api.incidents(hours, signal),
    refetchInterval: prefs.autoUpdate ? 60_000 : false,
    refetchIntervalInBackground: true,
    staleTime: 20_000,
  });
}

/** Alerts for this browser's offices, computed on the device. */
export function useAlerts(minSeverity?: number) {
  const { data } = useIncidents(0);
  const { offices } = useOffices();
  const { settings } = useAlertSettings();
  const min = minSeverity ?? settings.minSeverity;
  return useMemo(() => matchAlerts(offices, (data?.incidents ?? []).filter((i) => i.active), min), [data, offices, min]);
}
