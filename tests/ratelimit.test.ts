import { describe, expect, it } from "vitest";
import { rateLimit } from "../lib/ratelimit";
import { parseDuration } from "../lib/providers/demo";

const req = (ip: string) => new Request("http://x/api/agent", { headers: { "x-forwarded-for": ip } });

describe("rate limit", () => {
  it("allows 30 AI calls per hour per IP, then returns 429", () => {
    for (let i = 0; i < 30; i++) expect(rateLimit(req("1.1.1.1"), "ai")).toBeNull();
    const blocked = rateLimit(req("1.1.1.1"), "ai");
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBeTruthy();
  });
  it("counts IPs separately", () => {
    expect(rateLimit(req("2.2.2.2"), "ai")).toBeNull();
  });
});

describe("demo duration parsing", () => {
  it.each([
    ["चार दिन से।", "4 days"],
    ["दो हफ़्ते से", "2 weeks"],
    ["For four days.", "4 days"],
    ["నాలుగు రోజులుగా.", "4 days"],
    ["3 महीने", "3 months"],
  ])("%s -> %s", (text, want) => expect(parseDuration(text)).toBe(want));
});
