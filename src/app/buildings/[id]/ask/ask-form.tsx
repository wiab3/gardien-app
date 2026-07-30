"use client";

import { useState, useTransition } from "react";
import { askAboutBuildingContracts } from "@/lib/actions";
import type { ContractsQaAnswer } from "@/lib/contracts-qa";

// Story 4.1: first client component in the project that calls a Server
// Action directly (not via <form action={fn}>) to capture and render its
// return value inline — a plain <form action> can't display the answer in
// the same view without extra plumbing. Question/answer stay in component
// state only, never in the URL (Contract content may be sensitive).
export function AskForm({ buildingId }: { buildingId: number }) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<ContractsQaAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    startTransition(async () => {
      const response = await askAboutBuildingContracts(buildingId, question);
      if (response.ok) {
        setResult(response.result);
      } else {
        setError(response.error);
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-6"
    >
      <label htmlFor="question" className="sr-only">
        Votre question
      </label>
      <textarea
        id="question"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        required
        rows={3}
        placeholder="Ex : Quelle est la date de la prochaine visite ascenseur ?"
        className="block w-full rounded border border-slate-300 p-2 text-sm"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-tampon px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Recherche…" : "Poser la question"}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {result && (
        <div className="space-y-1 rounded border border-slate-200 bg-slate-50 p-3 text-sm">
          <p>{result.answer}</p>
          {result.sourceContractFilename && (
            <p className="text-slate-600">Source : {result.sourceContractFilename}</p>
          )}
        </div>
      )}
    </form>
  );
}
