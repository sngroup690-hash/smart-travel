import type { Metadata } from "next";
import { guidesDuSite } from "@/lib/travel/guides-reglages";
import { GuidesPratiques } from "@/components/travel/guides/GuidesPratiques";

export const metadata: Metadata = { title: "Guides pratiques" };
export const revalidate = 60;

// Frank (09/12/2026) : les guides PDF n'étaient trouvables que par un lien. Ils ont maintenant leur rubrique dans le menu :
// offerts à qui a l'accès complet ; les autres achètent le guide seul ou prennent l'accès complet.
export default async function PageGuidesPratiques() {
  const { guides } = await guidesDuSite();
  const liste = guides.filter((g) => !g.masque).map((g) => ({ slug: g.slug, titre: g.titre, sousTitre: g.sousTitre, prix: g.prix, prixBarre: g.prixBarre ?? null, image: g.image, drapeaux: g.drapeaux }));
  return <GuidesPratiques guides={liste} />;
}
