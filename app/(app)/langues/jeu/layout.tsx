import { FournisseurJeu } from "@/components/travel/langues/jeu/FournisseurJeu";

// Tous les écrans du jeu partagent le même état (goûts, missions du jour, miles), relu une seule fois.
export default function LayoutJeu({ children }: { children: React.ReactNode }) {
  return <FournisseurJeu>{children}</FournisseurJeu>;
}
