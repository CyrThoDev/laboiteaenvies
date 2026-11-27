"use client";

import { useState } from "react";
import { Bow } from "@/components/Bow";

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (r.ok) {
      window.location.href = "/";
      return;
    }
    const j = await r.json().catch(() => ({}));
    setError(j.error ?? "Connexion impossible");
    setBusy(false);
  }

  return (
    <main className="min-h-dvh grid place-items-center bg-berry px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl p-7 grid gap-4" style={{ background: "var(--bg)" }}>
        <Bow className="w-28 h-20 mx-auto -mt-2" />
        <h1 className="text-4xl text-center">La Boîte à Envies</h1>
        <p className="text-center" style={{ color: "var(--mut)" }}>
          Entre le mot de passe de la famille.
        </p>
        <label className="field">
          Mot de passe
          <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="font-bold" style={{ color: "var(--red2)" }}>{error}</p>}
        <button className="btn btn-pri" disabled={busy}>
          {busy ? "Vérification…" : "Entrer"}
        </button>
      </form>
    </main>
  );
}
