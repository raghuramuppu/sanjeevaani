// Visit store shared by patient and doctor screens.
// - Default: in-memory (single container, no DB) — used by `docker compose up`.
// - Optional: Upstash Redis REST when UPSTASH_REDIS_REST_URL/TOKEN (or Vercel's KV_REST_API_URL/TOKEN)
//   are set. Needed on serverless hosts (Vercel), where requests may hit different instances.
import type { Lang, Profile, Visit } from "./types";

const TTL_SEC = 24 * 60 * 60;
const PROFILE_TTL_SEC = 30 * 24 * 60 * 60;
const MAX = 200;

// ---------- memory backend ----------
const g = globalThis as unknown as { __visits?: Map<string, Visit> };
const mem: Map<string, Visit> = (g.__visits ??= new Map());
const gp = globalThis as unknown as { __profiles?: Map<string, Profile> };
const memProfiles: Map<string, Profile> = (gp.__profiles ??= new Map());

// ---------- redis backend (Upstash REST) ----------
function redisConf(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const c = redisConf()!;
  const res = await fetch(`${c.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`redis HTTP ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map((r) => {
    if (r.error) throw new Error(`redis: ${r.error}`);
    return r.result;
  });
}

export function storeBackend(): "redis" | "memory" {
  return redisConf() ? "redis" : "memory";
}

// ---------- API ----------
export async function saveVisit(v: Visit): Promise<void> {
  if (!redisConf()) {
    mem.set(v.id, v);
    if (mem.size > MAX) mem.delete(mem.keys().next().value!);
    return;
  }
  await redis([
    ["SET", `visit:${v.id}`, JSON.stringify(v), "EX", TTL_SEC],
    ["ZADD", "visits", v.createdAt, v.id],
    ["ZREMRANGEBYRANK", "visits", 0, -(MAX + 1)],
  ]);
}

export async function createVisit(lang: Lang): Promise<Visit> {
  const v: Visit = {
    id: crypto.randomUUID().slice(0, 8),
    createdAt: Date.now(),
    lang,
    status: "intake",
    transcript: [],
    followUps: 0,
    ruleFlags: [],
    insuranceTries: 0,
  };
  return v; // caller adds the greeting, then saveVisit()
}

export async function getVisit(id: string | null | undefined): Promise<Visit | undefined> {
  if (!id || !/^[0-9a-f-]{8}$/.test(id)) return undefined;
  if (!redisConf()) return mem.get(id);
  const [raw] = await redis([["GET", `visit:${id}`]]);
  return typeof raw === "string" ? (JSON.parse(raw) as Visit) : undefined;
}

export async function listVisits(): Promise<Visit[]> {
  if (!redisConf()) return [...mem.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  const [ids] = (await redis([["ZREVRANGE", "visits", 0, 29]])) as string[][];
  if (!ids?.length) return [];
  const [raws] = (await redis([["MGET", ...ids.map((i) => `visit:${i}`)]])) as (string | null)[][];
  return raws.filter((r): r is string => !!r).map((r) => JSON.parse(r) as Visit);
}

export function addTurn(v: Visit, role: "assistant" | "patient", text: string) {
  v.transcript.push({ role, text, at: Date.now() });
}

// ---------- profiles (family setup) ----------
export function newId(): string {
  return crypto.randomUUID().slice(0, 8);
}

export async function saveProfile(p: Profile): Promise<void> {
  if (!redisConf()) {
    memProfiles.set(p.id, p);
    return;
  }
  const cmds: (string | number)[][] = [["SET", `profile:${p.id}`, JSON.stringify(p), "EX", PROFILE_TTL_SEC]];
  for (const f of p.family) cmds.push(["SADD", `family:${f.mobile}`, p.id], ["EXPIRE", `family:${f.mobile}`, PROFILE_TTL_SEC]);
  await redis(cmds);
}

export async function getProfile(id: string | null | undefined): Promise<Profile | undefined> {
  if (!id || !/^[0-9a-f-]{8}$/.test(id)) return undefined;
  if (!redisConf()) return memProfiles.get(id);
  const [raw] = await redis([["GET", `profile:${id}`]]);
  return typeof raw === "string" ? (JSON.parse(raw) as Profile) : undefined;
}

/** Profiles whose family list contains this mobile number. */
export async function findProfilesByFamilyMobile(mobile: string): Promise<Profile[]> {
  if (!redisConf()) return [...memProfiles.values()].filter((p) => p.family.some((f) => f.mobile === mobile));
  const [ids] = (await redis([["SMEMBERS", `family:${mobile}`]])) as string[][];
  if (!ids?.length) return [];
  const [raws] = (await redis([["MGET", ...ids.map((i) => `profile:${i}`)]])) as (string | null)[][];
  return raws.filter((r): r is string => !!r).map((r) => JSON.parse(r) as Profile);
}
