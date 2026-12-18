"use client";

import { useAuth } from "./officeStore";
import { navFeature, type FeatureKey } from "./features";

/** Whether a link's page is switched on for this person (the server refuses it anyway when it isn't). */
export function useLinkOn() {
  const { user } = useAuth();
  const f = user?.features;
  return (href: string) => {
    const key = navFeature(href);
    return !key || !f || f[key] !== false;
  };
}

export function useIsAdmin() {
  return !!useAuth().user?.admin;
}

/** Whether one feature is on for this person (on until the server says otherwise). */
export function useFeature(key: FeatureKey) {
  return useAuth().user?.features?.[key] !== false;
}
