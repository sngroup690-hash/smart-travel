"use client";

// Deux petits boutons toujours visibles (en-têtes du site et de l'espace) : jour / nuit, et français / anglais.

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cx } from "@/components/ui/base";
import { activerAnglais, choisirLangue, langueChoisie, type Langue } from "@/lib/i18n/traduire";

const rond = "inline-flex h-10 min-w-10 items-center justify-center rounded-full border px-2 text-[13px] font-bold transition-colors";

export function BoutonsAffichage({ surPhoto = false }: { surPhoto?: boolean }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [langue, setLangue] = useState<Langue>("fr");

  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
    setLangue(langueChoisie());
  }, []);

  function basculerTheme() {
    const t = theme === "dark" ? "light" : "dark";
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("tv-theme", t);
    } catch {
      // Le choix vaudra pour cette visite.
    }
  }

  const style = surPhoto ? "border-[rgba(255,255,255,0.35)] bg-[rgba(0,0,0,0.30)] text-[#ffffff] backdrop-blur" : "border-line text-ink hover:border-green-600";
  return (
    <span className="flex items-center gap-1.5" data-pas-traduire>
      <button type="button" onClick={basculerTheme} aria-label={theme === "dark" ? "Passer en mode jour" : "Passer en mode nuit"} title={theme === "dark" ? "Mode jour" : "Mode nuit"} className={cx(rond, style)}>
        {theme === "dark" ? <Sun aria-hidden size={18} /> : <Moon aria-hidden size={18} />}
      </button>
      <button
        type="button"
        onClick={() => {
          const l = langue === "fr" ? "en" : "fr";
          setLangue(l);
          choisirLangue(l);
        }}
        aria-label={langue === "fr" ? "Voir le site en anglais" : "Voir le site en français"}
        title={langue === "fr" ? "Anglais" : "Français"}
        className={cx(rond, style)}
      >
        {langue === "fr" ? "EN" : "FR"}
      </button>
    </span>
  );
}

/** Monté une fois dans la mise en page : si l'anglais a été choisi, traduit chaque page. */
export function LangueAuDemarrage() {
  useEffect(() => {
    if (langueChoisie() === "en") void activerAnglais();
  }, []);
  return null;
}
