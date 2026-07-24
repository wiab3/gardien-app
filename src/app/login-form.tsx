"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(false);
    setSubmitting(true);

    // Always show a single generic message on failure — never relay
    // Better Auth's raw error text, which may or may not distinguish
    // "wrong password" from "unknown email" (AC 2).
    const { error: signInError } = await authClient.signIn.email({
      email,
      password,
    });

    setSubmitting(false);

    if (signInError) {
      setError(true);
      return;
    }

    router.refresh();
  }

  return (
    <div className="mx-auto max-w-sm rounded-lg bg-surface p-8">
      <h1 className="mb-6 text-2xl font-semibold text-encre">Connexion</h1>
      <form onSubmit={handleSubmit} className="grid gap-3">
        <input
          type="email"
          name="email"
          placeholder="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded border border-zinc p-2"
        />
        <input
          type="password"
          name="password"
          placeholder="Mot de passe"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded border border-zinc p-2"
        />
        {error ? (
          <p className="text-sm text-danger">Email ou mot de passe incorrect.</p>
        ) : null}
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-tampon px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          {submitting ? "Connexion en cours…" : "Se connecter"}
        </button>
      </form>
    </div>
  );
}
