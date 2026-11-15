// Drapeau d'un pays : une petite image (les drapeaux en caractères ne s'affichent pas sur Windows).
// Dessins libres du projet flag-icons (licence MIT), rangés dans public/drapeaux.

export function Drapeau({ code, taille = 16 }: { code: string | null | undefined; taille?: number }) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/drapeaux/${code.toLowerCase()}.svg`}
      alt=""
      width={Math.round((taille * 4) / 3)}
      height={taille}
      loading="lazy"
      className="inline-block shrink-0 rounded-[3px] align-[-2px]"
      style={{ width: Math.round((taille * 4) / 3), height: taille }}
    />
  );
}
