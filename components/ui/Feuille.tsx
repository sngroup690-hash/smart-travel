"use client";

// Feuille : monte du bas de l'écran sur téléphone et tablette,
// devient une fenêtre centrée sur ordinateur (section 3).

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

type Props = {
  ouverte: boolean;
  surFermeture: () => void;
  titre: string;
  description?: string;
  children: React.ReactNode;
};

export function Feuille({ ouverte, surFermeture, titre, description, children }: Props) {
  return (
    <Dialog.Root open={ouverte} onOpenChange={(etat) => !etat && surFermeture()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-apparaitre bg-overlay" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-[640px] animate-monter flex-col rounded-t-carte bg-white shadow-carte outline-none lg:inset-auto lg:left-1/2 lg:top-1/2 lg:max-h-[88dvh] lg:w-[520px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:animate-apparaitre lg:rounded-carte"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
            <Dialog.Title className="min-w-0 truncate font-titre text-[17px] font-semibold text-ink">{titre}</Dialog.Title>
            <Dialog.Close
              aria-label="Fermer"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-bg"
            >
              <X aria-hidden size={22} />
            </Dialog.Close>
          </div>
          {description ? (
            <Dialog.Description className="px-4 pt-3 text-petit text-ink-muted">{description}</Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{titre}</Dialog.Description>
          )}
          <div className="overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
