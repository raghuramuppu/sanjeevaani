"use client";
// Family setup: done once by a family member (typing is fine here, the patient never types).
// Her insurance details come from the (demo) health record for her mobile number.
import { useState } from "react";
import { setFamilyMobile, setProfileId, usePresent } from "@/lib/client/device";
import type { Insurance, Lang, Profile } from "@/lib/types";

type Rec = { name: string; age: number; insurance: Insurance; scheme: string; status: string; cardMasked: string };

const field = "w-full rounded-xl border-2 border-gray-300 p-3 text-xl";
const btn = "w-full rounded-xl bg-green-700 py-4 text-2xl font-bold text-white disabled:opacity-50";

export default function SetupApp() {
  usePresent(); // remembers ?present=1 for the session so the next page (the patient app) keeps recordings badge-free
  const [step, setStep] = useState(1);
  const [mobile, setMobile] = useState("");
  const [rec, setRec] = useState<Rec | null>(null);
  const [looked, setLooked] = useState(false);
  const [manual, setManual] = useState<Insurance>("pmjay");
  const [name, setName] = useState("");
  const [lang, setLang] = useState<Lang>("hi");
  const [famName, setFamName] = useState("");
  const [famMobile, setFamMobile] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Profile | null>(null);

  const lookup = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "lookup", mobile }),
      });
      const j = await r.json();
      setRec(j.found ? j.record : null);
      setLooked(true);
      if (j.found) setName(j.record.name);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          mobile,
          name,
          lang,
          insurance: manual,
          family: { name: famName, mobile: famMobile, relation: "son" },
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "failed");
      setProfileId(j.id);
      setFamilyMobile(j.family[0].mobile);
      setDone(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <main className="mx-auto max-w-xl space-y-5 px-4 py-8">
        <div className="rounded-3xl border-4 border-green-700 bg-green-50 p-6 text-center">
          <div className="text-6xl">✅</div>
          <h1 className="mt-2 text-3xl font-bold">
            {done.name.split(" ")[0]} ji&apos;s phone is ready
          </h1>
          <p className="mt-3 text-xl">
            {done.insuranceSource === "health_record" ? "Insurance details were taken from her health record." : "Insurance set by family."}{" "}
            {done.family[0].name} will get alerts in this app.
          </p>
        </div>
        <a href="/" className={`${btn} block text-center`}>
          Open SanjeeVaani for {done.name.split(" ")[0]} ji →
        </a>
        <a href="/family" className="block text-center text-lg text-gray-600 underline">
          Family view (alerts) →
        </a>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-8" style={{ fontSize: 18 }}>
      <header>
        <p className="text-sm font-bold uppercase text-green-700">Family setup · one time</p>
        <h1 className="text-3xl font-bold">Set up SanjeeVaani for your mother</h1>
        <p className="text-gray-600">She will never need to type. You enter these details once.</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-gray-300 p-4">
        <h2 className="text-xl font-bold">1 · Her mobile number</h2>
        <input
          className={field}
          inputMode="numeric"
          placeholder="10-digit mobile number"
          value={mobile}
          onChange={(e) => {
            setMobile(e.target.value);
            setLooked(false);
            setRec(null);
          }}
        />
        <button type="button" className={btn} disabled={busy || mobile.replace(/\D/g, "").length < 10} onClick={lookup}>
          Find her health record
        </button>
        <p className="text-sm text-gray-500">Demo: try 9876500001 (Savitri Devi, Ayushman) or 9876500002 (ESIC).</p>

        {looked && rec && (
          <div className="rounded-xl bg-green-50 p-3 text-green-900">
            <div className="text-xl font-bold">✓ Health record found</div>
            <div>
              {rec.name}, {rec.age}
            </div>
            <div>
              {rec.scheme}: {rec.status} · card {rec.cardMasked}
            </div>
            <div className="text-sm">(demo record; in production this comes from ABDM / NHA)</div>
          </div>
        )}
        {looked && !rec && (
          <div className="space-y-2 rounded-xl bg-amber-50 p-3">
            <div className="font-bold">No health record found. Enter details yourself:</div>
            <input className={field} placeholder="Her name" value={name} onChange={(e) => setName(e.target.value)} />
            <select className={field} value={manual} onChange={(e) => setManual(e.target.value as Insurance)}>
              <option value="pmjay">Ayushman Bharat (PM-JAY) card</option>
              <option value="esic">ESIC card</option>
              <option value="none">No card</option>
            </select>
          </div>
        )}
      </section>

      {looked && (
        <section className="space-y-3 rounded-2xl border border-gray-300 p-4">
          <h2 className="text-xl font-bold">2 · Her language</h2>
          <div className="grid grid-cols-3 gap-2">
            {(["hi", "te", "en"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-xl py-3 text-xl font-bold ${lang === l ? "bg-green-700 text-white" : "bg-gray-100"}`}
              >
                {l === "hi" ? "हिंदी" : l === "te" ? "తెలుగు" : "English"}
              </button>
            ))}
          </div>
        </section>
      )}

      {looked && (
        <section className="space-y-3 rounded-2xl border border-gray-300 p-4">
          <h2 className="text-xl font-bold">3 · Who should get alerts?</h2>
          <input className={field} placeholder="Your name (e.g. Ramesh)" value={famName} onChange={(e) => setFamName(e.target.value)} />
          <input className={field} inputMode="numeric" placeholder="Your mobile number" value={famMobile} onChange={(e) => setFamMobile(e.target.value)} />
          <button
            type="button"
            className={btn}
            disabled={busy || !famName.trim() || famMobile.replace(/\D/g, "").length < 10 || (!rec && !name.trim())}
            onClick={create}
          >
            Finish setup
          </button>
          <p className="text-sm text-gray-500">You will see alerts at the Family view of this app when she is unwell, in an emergency, and when her medicines are decided.</p>
        </section>
      )}

      {error && <p className="rounded bg-red-50 p-3 text-red-800">{error}</p>}
    </main>
  );
}
