// Distance à vol d'oiseau entre deux points de la carte, en kilomètres.

export type Position = { latitude: number; longitude: number };

export function distanceKm(a: Position, b: Position): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** « 850 m », « 3,2 km », « 240 km ». */
export function ecrireDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 100) * 10} m`;
  if (km < 20) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km)} km`;
}

/** Lien d'itinéraire qui s'ouvre dans l'application de cartes du téléphone. */
export function lienItineraire(p: { latitude: number | null; longitude: number | null; nom: string; adresse: string; ville: string }): string {
  if (p.latitude !== null && p.longitude !== null) return `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.nom, p.adresse, p.ville].filter(Boolean).join(", "))}`;
}
