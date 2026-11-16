import type { Metadata } from "next";
import { Parrainage } from "@/components/travel/parrainage/Parrainage";

export const metadata: Metadata = { title: "Inviter" };

export default function PageParrainage() {
  return <Parrainage />;
}
