import type { Metadata } from "next";
import { Clients } from "@/components/travel/admin/Clients";

export const metadata: Metadata = { title: "Clients" };

export default function PageClients() {
  return <Clients />;
}
