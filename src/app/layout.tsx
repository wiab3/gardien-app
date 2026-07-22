import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gardien",
  description: "L'agent IA qui veille sur la gestion technique de vos copropriétés.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-zinc text-encre font-sans">
        <header className="border-b border-slate-300 bg-white/80 px-6 py-4">
          <a href="/" className="text-xl font-semibold">
            Gardien
          </a>
        </header>
        <main className="mx-auto max-w-4xl px-6 py-10">{children}</main>
      </body>
    </html>
  );
}
