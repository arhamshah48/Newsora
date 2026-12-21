"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type Scope } from "./api";
import { usePrefs } from "./storage";

/** The account's preferred countries, kept on the server so they follow the reader to any device. */

export interface Coverage { iso2: string; sources: number; rated: number; top: string[] }
export interface Place { iso2: string; lat: number; lon: number }
export interface Profile { countries: string[] | null; coverage: Coverage[]; places: Place[] }

async function call<T>(init?: RequestInit): Promise<T> {
  const res = await fetch("/api/profile", { ...init, headers: { Accept: "application/json", "Content-Type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

export function useProfile() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["profile"], queryFn: () => call<Profile>(), staleTime: 5 * 60_000 });
  const save = useMutation({
    mutationFn: (countries: string[]) => call<{ countries: string[]; places: Place[] }>({ method: "PUT", body: JSON.stringify({ countries }) }),
    // Optimistic: the new countries show at once (menus, scope); restored if the server refuses.
    onMutate: async (countries) => {
      await qc.cancelQueries({ queryKey: ["profile"] });
      const before = qc.getQueryData<Profile>(["profile"]);
      qc.setQueryData<Profile>(["profile"], (p) => ({ coverage: p?.coverage ?? [], places: p?.places ?? [], countries }));
      return { before };
    },
    onError: (_e, _v, ctx) => { if (ctx?.before) qc.setQueryData(["profile"], ctx.before); },
    onSuccess: (r) => {
      qc.setQueryData<Profile>(["profile"], (p) => ({ coverage: p?.coverage ?? [], countries: r.countries, places: r.places }));
      // Everything scoped to the old countries is out of date.
      qc.invalidateQueries({ predicate: (x) => x.queryKey[0] !== "profile" && x.queryKey[0] !== "status" });
    },
  });
  return { ...q, save };
}

/**
 * What the news on screen is limited to: the account's countries (the default), or everywhere. `ready` is false
 * until the profile has loaded, so pages don't fetch the world first and then their own countries.
 */
export function useScope(): { countries: Scope; mine: boolean; chosen: string[]; ready: boolean; setMine: (v: boolean) => void } {
  const { prefs, update } = usePrefs();
  const p = useProfile();
  const chosen = p.data?.countries ?? [];
  const mine = prefs.scope !== "world";
  return {
    countries: mine && chosen.length ? chosen : null,
    mine,
    chosen,
    ready: !p.isLoading,
    setMine: (v) => update({ scope: v ? "mine" : "world" }),
  };
}

/** Query-key part for a scope, so each set of countries is cached separately. */
export const scopeKey = (c: Scope) => (c && c.length ? [...c].sort().join(",") : "world");
