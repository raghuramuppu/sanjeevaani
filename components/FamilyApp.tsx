"use client";
// The family member's screen in the same app: linked parents + a live alert feed.
import { useEffect, useRef, useState } from "react";
import { getFamilyMobile, setFamilyMobile } from "@/lib/client/device";
import type { Alert, Profile } from "@/lib/types";

function beep(urgent: boolean) {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const tones = urgent ? [880, 660, 880] : [660, 880];
    tones.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.value = 0.08;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.16);
      o.stop(ctx.currentTime + i * 0.16 + 0.12);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  } catch {
    /* sound is optional */
  }
}

function ago(ts: number) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  return s < 60 ? "just now" : `${Math.round(s / 60)} min ago`;
}

export default function FamilyApp() {
  const [mobile, setMobile] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("mobile");
    const m = q ?? getFamilyMobile();
    if (q) setFamilyMobile(q);
    if (m) setSaved(m);
  }, []);

  useEffect(() => {
    if (!saved) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/profile?family=${encodeURIComponent(saved)}`, { cache: "no-store" });
        if (!r.ok || !alive) return;
        const list: Profile[] = await r.json();
        setProfiles(list);
        const all = list.flatMap((p) => p.alerts);
        if (seen.current === null) {
          seen.current = new Set(all.map((a) => a.id)); // first load: nothing is "new"
          return;
        }
        const added = all.filter((a) => !seen.current!.has(a.id));
        if (added.length) {
          added.forEach((a) => seen.current!.add(a.id));
          setFresh((f) => new Set([...f, ...added.map((a) => a.id)]));
          const urgent = added.some((a) => a.level === "urgent");
          beep(urgent);
          try {
            navigator.vibrate?.(urgent ? [300, 120, 300, 120, 300] : [200]);
          } catch {}
        }
      } catch {}
    };
    load();
    const id = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [saved]);

  if (!saved) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-10">
        <h1 className="text-3xl font-bold">Family view</h1>
        <p className="text-gray-600">Enter the mobile number you gave during setup to see alerts about your parent.</p>
        <input
          className="w-full rounded-xl border-2 border-gray-300 p-3 text-xl"
          inputMode="numeric"
          placeholder="Your mobile number"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
        />
        <button
          type="button"
          disabled={mobile.replace(/\D/g, "").length < 10}
          onClick={() => {
            const m = mobile.replace(/\D/g, "").slice(-10);
            setFamilyMobile(m);
            setSaved(m);
          }}
          className="w-full rounded-xl bg-green-700 py-4 text-2xl font-bold text-white disabled:opacity-50"
        >
          Continue
        </button>
      </main>
    );
  }

  const alerts: (Alert & { who: Profile })[] = profiles
    .flatMap((p) => p.alerts.map((a) => ({ ...a, who: p })))
    .sort((a, b) => b.at - a.at);

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-5" style={{ fontSize: 18 }}>
      <header>
        <p className="text-sm font-bold uppercase text-green-700">SanjeeVaani · Family</p>
        <h1 className="text-3xl font-bold">
          {profiles[0] ? `${profiles[0].family.find((f) => f.mobile === saved)?.name ?? "You"}, ` : ""}
          your family
        </h1>
      </header>

      {profiles.length === 0 && <p className="rounded-xl bg-gray-100 p-4 text-gray-600">No one is linked to this number yet. Set up a parent first.</p>}

      {profiles.map((p) => (
        <div key={p.id} className="rounded-2xl border border-gray-300 p-3">
          <div className="text-xl font-bold">
            👵 {p.name}, {p.age}
          </div>
          <div className="text-gray-600">Ayushman / insurance card: on file ✓</div>
          <a href={`tel:${p.mobile}`} className="mt-2 inline-block rounded-lg bg-gray-100 px-3 py-2 font-semibold">
            📞 Call {p.name.split(" ")[0]}
          </a>
        </div>
      ))}

      <h2 className="pt-2 text-lg font-bold">Alerts</h2>
      {alerts.length === 0 && <p className="text-gray-500">All quiet. You will see an alert here when she needs you.</p>}
      <ul className="space-y-3">
        {alerts.map((a) => (
          <li
            key={a.id}
            className={`rounded-2xl p-4 shadow ${
              a.level === "urgent" ? "bg-red-600 text-white" : "border-2 border-blue-300 bg-blue-50"
            } ${fresh.has(a.id) ? "sv-slide-in" : ""}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-xl font-extrabold">
                {a.level === "urgent" ? "🚨 " : a.kind === "medicines" ? "💊 " : "⚠️ "}
                {a.title}
              </div>
              <div className={`shrink-0 text-sm ${a.level === "urgent" ? "text-red-100" : "text-gray-500"}`}>{ago(a.at)}</div>
            </div>
            <p className="mt-1 text-lg">{a.body}</p>
            {a.level === "urgent" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href="tel:108" className="rounded-xl bg-white py-3 text-center text-xl font-extrabold text-red-700">
                  📞 Call 108
                </a>
                <a href={`tel:${a.who.mobile}`} className="rounded-xl bg-red-800 py-3 text-center text-xl font-bold">
                  📞 Call {a.who.name.split(" ")[0]}
                </a>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="pt-2 text-center text-sm text-gray-500">Alerts appear here in the app. WhatsApp / SMS delivery is planned for Round 3.</p>
    </main>
  );
}
