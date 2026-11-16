import type { Metadata } from "next";
import { GardeAdmin } from "@/components/travel/admin/GardeAdmin";

// Tableau de bord des administrateurs. La porte (GardeAdmin) n'affiche rien à qui n'est pas administrateur ;
// la vraie barrière est dans la base : chaque fonction tv_admin_* revérifie le compte.
export const metadata: Metadata = {
  title: { default: "Administration", template: "%s · Administration Smart TRAVEL" },
  robots: { index: false, follow: false },
};

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return <GardeAdmin>{children}</GardeAdmin>;
}
