// Zentrale Zuordnung: ein Hero-Bild pro Hauptmenü-Bereich.
// Alle Unterseiten eines Bereichs teilen sich dasselbe Bild.
// Bilder: KI-generiert (Krea, Modell "Krea 2 Large", 17.12.2026), ohne Personen
// und ohne Text -- keine fremden Fotos (Rundverfuegung Urheberrecht 12/2026).
// Im Impressum unter "Bildnachweis" als KI-generiert gekennzeichnet.

export const heroImages = {
  unsereSchule: "/hero/ki-flur.jpg",
  schulalltag: "/hero/ki-klassenraum.jpg",
  beratungService: "/hero/ki-beratung.jpg",
  anmeldung: "/hero/ki-schreibtisch.jpg",
  kontakt: "/hero/ki-eingang.jpg",
} as const;

/**
 * Liefert das passende Hero-Bild zum aktuellen Pfad – ein Bild je Hauptmenüpunkt.
 */
export function getHeroImage(pathname: string): string {
  // Unsere Schule (inkl. Kollegium unter /lehrer)
  if (pathname.startsWith("/unsere-schule") || pathname.startsWith("/lehrer")) {
    return heroImages.unsereSchule;
  }
  // Schulalltag (Unterricht, Ganztag)
  if (pathname.startsWith("/unterricht") || pathname.startsWith("/ganztag")) {
    return heroImages.schulalltag;
  }
  // Beratung & Service (Beratung, Eltern, Förderverein, Termine, Downloads)
  if (
    pathname.startsWith("/beratung") ||
    pathname.startsWith("/eltern") ||
    pathname.startsWith("/foerderverein") ||
    pathname.startsWith("/veranstaltungen") ||
    pathname.startsWith("/service")
  ) {
    return heroImages.beratungService;
  }
  // Eigenständige Seiten
  if (pathname.startsWith("/anmeldung")) return heroImages.anmeldung;
  if (pathname.startsWith("/kontakt")) return heroImages.kontakt;

  // Fallback
  return heroImages.unsereSchule;
}
