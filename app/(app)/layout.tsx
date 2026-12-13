import { BarreOnglets, EnTete, MenuOrdinateur } from "@/components/travel/Coque";
import { BandeauCommunaute } from "@/components/travel/Communaute";
import { AnnonceEssai, BandeauEssai, Garde } from "@/components/travel/Garde";
import { LierParrainage } from "@/components/travel/parrainage/LierParrainage";
import PorteSmart from "@/components/PorteSmart";

// L'espace personnel : menu à gauche sur ordinateur, onglets en bas sur téléphone.
export default function LayoutApp({ children }: { children: React.ReactNode }) {
  // Un compte par Smart : une personne connectée qui n'a pas encore de compte Smart Travel le crée avant d'entrer
  return (
    <PorteSmart smart="smart-travel" nomSmart="Smart Travel">
    <Garde>
      <div className="flex min-h-dvh">
        <MenuOrdinateur />
        <div className="flex min-w-0 flex-1 flex-col">
          <EnTete />
          <BandeauEssai />
          <main className="scene mx-auto w-full max-w-[760px] flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+104px)] pt-5 lg:pb-12 lg:pt-8">{children}</main>
        </div>
        <BarreOnglets />
      </div>
      {/* Parrainage (session langues-ludiques, 16/11) : rattache un nouvel inscrit à la personne qui l'a invité. */}
      <LierParrainage />
      {/* Tunnel du 16/11/2026 : « c'est gratuit pour vous pendant N jours », une fois dans l'espace. */}
      <AnnonceEssai />
      {/* Frank (13/12/2026) : inviter, sans bloquer, à rejoindre le groupe WhatsApp et à installer l'appli. */}
      <BandeauCommunaute />
    </Garde>
    </PorteSmart>
  );
}
