"use client";
// Per-device storage for the family setup. Every access is wrapped: storage can be blocked or empty, and the app must still work.
import { useEffect, useState } from "react";

const PROFILE_KEY = "sv_profile_id";
const FAMILY_KEY = "sv_family_mobile";
const PRESENT_KEY = "sv_present";

const read = (store: "local" | "session", key: string): string | null => {
  try {
    return (store === "local" ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
};
const write = (store: "local" | "session", key: string, value: string) => {
  try {
    (store === "local" ? window.localStorage : window.sessionStorage).setItem(key, value);
  } catch {
    /* ignore */
  }
};

export const getProfileId = () => read("local", PROFILE_KEY);
export const setProfileId = (id: string) => write("local", PROFILE_KEY, id);
export const getFamilyMobile = () => read("local", FAMILY_KEY);
export const setFamilyMobile = (m: string) => write("local", FAMILY_KEY, m);

/** URL query overrides, remembered for the session: ?profile=<id>, ?present=1 (hide demo badges for recordings), ?path=redflag. */
export function readUrlFlags(): { profile: string | null; present: boolean; path: "redflag" | null } {
  const q = new URLSearchParams(window.location.search);
  if (q.get("present") === "1") write("session", PRESENT_KEY, "1");
  const profile = q.get("profile");
  if (profile) setProfileId(profile);
  return {
    profile: profile ?? getProfileId(),
    present: read("session", PRESENT_KEY) === "1",
    path: q.get("path") === "redflag" ? "redflag" : null,
  };
}

/** True when the page was opened with ?present=1 (video recording): demo badges are hidden. */
export function usePresent(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(readUrlFlags().present);
  }, []);
  return on;
}
