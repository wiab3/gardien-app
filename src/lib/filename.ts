// Shared by src/lib/actions.ts (uploaded contract filenames, Story 2.1) and
// src/app/buildings/[id]/ppt-export/route.ts (export filenames, Story 3.2) —
// transliterate accents (NFD + strip diacritics) rather than dropping them,
// then restrict to a safe filename character set. Callers building a disk
// path from untrusted input (e.g. an uploaded file's name) must still call
// path.basename(...) themselves first — this only sanitizes characters, it
// doesn't strip directory components.
export function sanitizeFilename(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
}
