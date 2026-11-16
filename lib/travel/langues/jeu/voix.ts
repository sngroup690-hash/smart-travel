// Lecture à voix haute par la voix du téléphone (gratuite, sans rien installer).
// Si le téléphone n'a pas de voix pour la langue, rien ne se passe : le bouton « Écouter » ne s'affiche pas.

export function voixDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

/** Vrai quand le téléphone a une voix pour cette langue (« de-DE », « en-GB »…). */
export function voixPour(code: string): boolean {
  if (!voixDisponible()) return false;
  const debut = code.slice(0, 2).toLowerCase();
  const voix = window.speechSynthesis.getVoices();
  // Certains téléphones ne donnent la liste des voix qu'après un instant : dans le doute, on laisse essayer.
  return voix.length === 0 || voix.some((v) => v.lang.toLowerCase().startsWith(debut));
}

export function dire(texte: string, code: string): void {
  if (!voixDisponible()) return;
  try {
    const synthese = window.speechSynthesis;
    synthese.cancel();
    const parole = new SpeechSynthesisUtterance(texte.replace(/_+/g, " ").replace(/[«»]/g, ""));
    parole.lang = code;
    parole.rate = 0.9;
    const debut = code.slice(0, 2).toLowerCase();
    const voix = synthese.getVoices();
    const choisie = voix.find((v) => v.lang.toLowerCase() === code.toLowerCase()) ?? voix.find((v) => v.lang.toLowerCase().startsWith(debut));
    if (choisie) parole.voice = choisie;
    synthese.speak(parole);
  } catch {
    // Pas de voix : le texte reste lisible à l'écran.
  }
}
