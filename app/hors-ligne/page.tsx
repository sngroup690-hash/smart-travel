import { Logo } from "@/components/travel/Coque";

export const metadata = { title: "Hors connexion" };

export default function PageHorsLigne() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo taille={56} />
      <h1 className="titre-lueur text-[24px]">Pas de connexion</h1>
      <p className="text-petit text-ink-muted">Cette page n&apos;a pas encore été ouverte sur ce téléphone. Retrouvez du réseau, puis réessayez.</p>
    </main>
  );
}
