"use client";

// Story 2.4: rejecting an Obligation is final — there's no undo action and no
// page ever shows rejected rows again — so require an explicit confirmation
// before the form actually submits.
export function RejectObligationButton() {
  return (
    <button
      type="submit"
      className="rounded border border-slate-300 px-3 py-1.5 text-sm"
      onClick={(e) => {
        if (
          !confirm(
            "Rejeter définitivement cette Obligation ? Elle n'apparaîtra jamais dans le Registre et cette action ne peut pas être annulée.",
          )
        ) {
          e.preventDefault();
        }
      }}
    >
      Rejeter
    </button>
  );
}
