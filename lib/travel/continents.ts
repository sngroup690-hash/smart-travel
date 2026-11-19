// Continent de chaque pays (codes ISO à 2 lettres), pour les filtres de « Où aller sans visa ? ».

export type Continent = "afrique" | "europe" | "amerique" | "asie" | "oceanie";

export const CONTINENTS: { code: Continent; nom: string }[] = [
  { code: "afrique", nom: "Afrique" },
  { code: "europe", nom: "Europe" },
  { code: "amerique", nom: "Amériques" },
  { code: "asie", nom: "Asie et Moyen-Orient" },
  { code: "oceanie", nom: "Océanie" },
];

const LISTES: Record<Continent, string> = {
  afrique:
    "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH RE YT SH",
  europe:
    "AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA FO GI GG JE IM AX",
  amerique:
    "AG AR BS BB BZ BO BR CA CL CO CR CU DM DO EC SV GD GT GY HT HN JM MX NI PA PY PE KN LC VC SR TT US UY VE PR AW CW BM KY TC VG VI GL GF GP MQ BQ SX MF BL PM AI MS FK",
  asie:
    "AF AM AZ BH BD BT BN KH CN GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE",
  oceanie: "AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU NC PF CK NU",
};

const PAR_CODE = new Map<string, Continent>();
for (const [c, l] of Object.entries(LISTES) as [Continent, string][]) for (const code of l.split(" ")) PAR_CODE.set(code, c);

export function continentDe(code: string): Continent {
  return PAR_CODE.get(code.toUpperCase()) ?? "asie";
}

let noms: Intl.DisplayNames | null = null;
/** Nom du pays en français (« Rwanda », « Côte d'Ivoire »…). */
export function nomPays(code: string): string {
  const c = code.toUpperCase();
  if (c === "XK") return "Kosovo";
  try {
    noms ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return (noms.of(c) ?? c).replace("’", "'");
  } catch {
    return c;
  }
}

/** Pays de départ de « Où aller sans visa ? » : toute l'Afrique francophone, avec la capitale (ville de départ des vols). */
export const DEPARTS_VOYAGE: { code: string; capitale: string }[] = [
  { code: "CM", capitale: "Douala" },
  { code: "CI", capitale: "Abidjan" },
  { code: "SN", capitale: "Dakar" },
  { code: "CD", capitale: "Kinshasa" },
  { code: "BJ", capitale: "Cotonou" },
  { code: "TG", capitale: "Lomé" },
  { code: "ML", capitale: "Bamako" },
  { code: "BF", capitale: "Ouagadougou" },
  { code: "GN", capitale: "Conakry" },
  { code: "GA", capitale: "Libreville" },
  { code: "CG", capitale: "Brazzaville" },
  { code: "TD", capitale: "N'Djamena" },
  { code: "NE", capitale: "Niamey" },
  { code: "CF", capitale: "Bangui" },
  { code: "GQ", capitale: "Malabo" },
  { code: "MG", capitale: "Antananarivo" },
  { code: "RW", capitale: "Kigali" },
  { code: "BI", capitale: "Bujumbura" },
  { code: "DJ", capitale: "Djibouti" },
  { code: "KM", capitale: "Moroni" },
  { code: "MR", capitale: "Nouakchott" },
  { code: "MA", capitale: "Casablanca" },
  { code: "TN", capitale: "Tunis" },
  { code: "DZ", capitale: "Alger" },
  { code: "SC", capitale: "Victoria" },
  { code: "MU", capitale: "Port-Louis" },
];
