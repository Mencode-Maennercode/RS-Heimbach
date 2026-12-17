export const schoolInfo = {
  name: "Realschule Am Heimbach",
  shortName: "RS Heimbach",
  address: "Heimbachstraße 10",
  city: "53840 Troisdorf",
  phone: "02241 - 77715",
  phoneLink: "tel:+49224177715",
  fax: "02241 - 75105",
  email: "schule.verwaltung@rs-heimbach.de",
  instagram: "rs_heimbach",
  // Online-Krankmeldung: Nextcloud-Formular (eigene Cloud). Wird auf der Seite
  // /krankmeldung und in den Cross-Links verlinkt. Bei neuem Formular hier ändern.
  krankmeldungUrl: "https://cloud.rs-heimbach.de/apps/forms/s/5TbFkcjxm3ZDk8ajoWmGMFNn",
  students: 590,
  teachers: 55,
  specialEdTeachers: 5,
  founded: 1939,
  motto: "Gemeinsam wachsen – Zukunft gestalten",
};

export const navItems = [
  { label: "Start", href: "/" },
  {
    label: "Unsere Schule",
    href: "/unsere-schule",
    children: [
      { label: "Über uns", href: "/unsere-schule" },
      { label: "Schulleitung", href: "/unsere-schule/schulleitung" },
      { label: "Kollegium", href: "/lehrer" },
      { label: "Sekretariat", href: "/unsere-schule/sekretariat" },
      { label: "Schülervertretung (SV)", href: "/unsere-schule/sv" },
    ],
  },
  {
    label: "Schulalltag",
    href: "/unterricht",
    children: [
      { label: "Schulzeiten & Raster", href: "/unterricht/schulzeiten" },
      { label: "Fächer & Differenzierung", href: "/unterricht/faecher" },
      { label: "Ganztag & Wahlunterricht", href: "/ganztag" },
      { label: "Projekte & Programme", href: "/unterricht/projekte" },
      { label: "Mensa", href: "/unterricht/mensa" },
    ],
  },
  {
    label: "Beratung & Service",
    href: "/beratung",
    children: [
      { label: "Schulberatung", href: "/beratung" },
      { label: "Schulpflegschaft", href: "/eltern/schulpflegschaft" },
      { label: "Förderverein", href: "/foerderverein" },
      { label: "Termine", href: "/veranstaltungen" },
      { label: "Downloads", href: "/service" },
    ],
  },
  { label: "Kontakt", href: "/kontakt" },
];

// Lehrer- und News-Inhalte kommen aus einem Google Sheet, das per
// google-apps-script/Code.gs + scripts/sheets-sync.mjs periodisch (und
// manuell ueber das "Jetzt aktualisieren"-Menue im Sheet) nach
// lib/data/school-content.json synchronisiert wird. Siehe
// GOOGLE_SHEETS_ANLEITUNG.md fuer die Einrichtung.
import schoolContent from "./data/school-content.json";
import teacherPhotos from "./data/teacher-photos.json";
import { teacherBackground } from "./teacherAvatar";
import {
  bioParts,
  classRoleLabel,
  collectSubjects,
  displayName,
  genderRole,
  isSvLehrerTask,
  matchSurname,
  normalizeAnrede,
  normalizeBio,
  normalizeSubjects,
  photoKey,
  schoolEmail,
} from "./teachers";

// Zeigt an, wenn ein News-Eintrag kein eigenes Bild hat (Sheet-Spalte
// "Bild-URL" leer oder Datei nicht gefunden) -- dasselbe Foto wie im
// Aktuelles-Hero (siehe lib/heroImages.ts), passt inhaltlich statt eines
// austauschbaren Fremd-Stockfotos.
const FALLBACK_IMAGE = "/hero/ki-schreibtisch.jpg";

// Fotos werden automatisch ueber den Nachnamen zugeordnet: scripts/teacher-photos.mjs
// listet vor jedem Build alles auf, was in public/images/lehrer bzw.
// public/images/schulleitung liegt. Ein neues Foto ist damit allein durch
// Ablegen der Datei "<nachname>.jpg" auf der Website — im Google Sheet ist
// dafuer keine Spalte noetig.
const PHOTO_INDEX: Record<string, string> = Object.fromEntries(
  Object.entries(teacherPhotos as Record<string, string>).map(([slug, url]) => [
    photoKey(slug),
    url,
  ])
);

function findPhoto(nachname: string): string | undefined {
  return PHOTO_INDEX[photoKey(nachname)];
}

/**
 * Eine Zeile aus dem Sheet in die Form bringen, die die Website anzeigt:
 * Anrede statt Vorname, Rolle passend gegendert, Faecher/Bio einheitlich
 * sortiert und das Foto automatisch zugeordnet.
 */
function prepareTeacher(t: (typeof schoolContent.lehrer)[number]) {
  const anrede = normalizeAnrede(t.anrede ?? "");
  const subjects = normalizeSubjects(t.faecher);
  const name = displayName(anrede, t.nachname);
  return {
    id: t.id,
    nachname: t.nachname,
    name,
    anrede,
    role: genderRole(t.rolle, anrede),
    subjects,
    // Ohne Foto ein deterministisch aus dem Namen erzeugtes SVG-Muster.
    image: findPhoto(t.nachname) ?? teacherBackground(name, { subject: subjects[0] }),
    bio: normalizeBio(t.bio),
    bioTasks: bioParts(t.bio),
    isLeadership: t.schulleitung,
    phone: t.telefon,
    // "Ja" in der Email-Spalte heisst: persoenliche Adresse anzeigen. Steht
    // dort nichts, bleibt es beim allgemeinen Verwaltungspostfach (siehe
    // unten, wo `schoolInfo.email` einspringt).
    email: /^(ja|yes|true|x)$/i.test(t.email.trim())
      ? schoolEmail(t.vorname, t.nachname)
      : "",
  };
}

// In Sheet-Reihenfolge — die Schulleitungs-Seite behaelt dadurch ihre
// Hierarchie (Schulleiter zuerst); das Kollegium wird unten alphabetisch
// sortiert.
const preparedTeachers = schoolContent.lehrer.map(prepareTeacher);

// Klassenleitungen aus dem gleichnamigen Sheet-Tab: pro Lehrkraft die noch
// ungegenderten Rollen-Labels ("Klassenlehrer*in 5A"). Der Cast faengt ab,
// dass das Feld fehlt, solange der Tab im Sheet noch nicht angelegt bzw. das
// Apps-Script noch nicht neu bereitgestellt wurde.
const classRows =
  (schoolContent as unknown as {
    klassenlehrer?: Array<{ klasse?: string; lehrer?: string; co?: string[] }>;
  }).klassenlehrer ?? [];

const CLASS_ROLES = (() => {
  const surnames = preparedTeachers.map((t) => t.nachname);
  const byTeacher = new Map<string, string[]>();

  // Ein im Tab eingetragener Nachname wird der Lehrkraft zugeordnet und
  // bekommt das Label an deren Schluessel gehaengt. Namen ohne Treffer im
  // Lehrer-Tab werden ignoriert - lieber kein Badge als eins an der
  // falschen Person.
  const add = (rawName: string | undefined, label: string) => {
    const matched = matchSurname(rawName ?? "", surnames);
    if (!matched) return;
    const key = photoKey(matched);
    byTeacher.set(key, [...(byTeacher.get(key) ?? []), label]);
  };

  for (const row of classRows) {
    const klasse = (row.klasse ?? "").trim();
    if (!klasse) continue;
    add(row.lehrer, classRoleLabel(klasse, false));
    for (const co of row.co ?? []) add(co, classRoleLabel(klasse, true));
  }

  // Eigene Klassenleitung vor Co-Leitung, danach nach Klassenname — damit
  // die Reihenfolge unabhaengig von der Zeilenfolge im Sheet immer gleich ist.
  // `numeric` sortiert die Jahrgaenge wie erwartet (5B vor 10C statt danach).
  for (const [key, labels] of byTeacher) {
    byTeacher.set(
      key,
      [...labels].sort((a, b) => {
        const co = Number(a.startsWith("Co-")) - Number(b.startsWith("Co-"));
        return co !== 0 ? co : a.localeCompare(b, "de", { numeric: true });
      })
    );
  }
  return byTeacher;
})();

// Die "Bio"-Spalte im Google Sheet traegt die zusaetzlichen Aufgaben einer
// Lehrkraft neben dem Fachunterricht (z. B. "Sonderpädagoge, SV-Lehrer").
// Jede der per Komma getrennten Aufgaben wird als eigenes gruenes Badge
// angezeigt. Die Klassenleitung steht dabei immer vorn.
// Bei der Schulleitung enthaelt die Bio stattdessen eine lange Aufgabenliste
// als Fliesstext - die erscheint nicht als Badge, die Klassenleitung schon.
// Das Kollegium ist immer nach Nachname sortiert.
export const teachers = [...preparedTeachers]
  .sort((a, b) => a.nachname.localeCompare(b.nachname, "de"))
  .map((t) => ({
    id: t.id,
    name: t.name,
    role: t.role,
    subjects: t.subjects,
    image: t.image,
    bio: t.bio,
    secondTasks: [
      ...(CLASS_ROLES.get(photoKey(t.nachname)) ?? []).map((r) => genderRole(r, t.anrede)),
      ...(t.isLeadership ? [] : t.bioTasks),
    ],
    // Ohne "Ja" im Sheet steht die allgemeine Adresse der Verwaltung.
    email: t.email || schoolInfo.email,
  }));

export const leadershipTeam = preparedTeachers
  .filter((t) => t.isLeadership)
  .map((t) => ({
    name: t.name,
    role: t.role,
    image: t.image,
    bio: t.bio,
    subjects: t.subjects,
    phone: t.phone || `${schoolInfo.phone} (Sekretariat)`,
    email: t.email || schoolInfo.email,
  }));

// Lehrkraefte mit "SV-Lehrer" in der Bio-Spalte -- erscheinen als
// Vertrauenslehrer auf der SV-Seite. Keine eigene Sheet-Spalte noetig, die
// Zuordnung laeuft ueber denselben Bio-Eintrag wie das gruene Badge auf der
// Kollegium-Seite.
export const svTeachers = preparedTeachers
  .filter((t) => t.bioTasks.some(isSvLehrerTask))
  .map((t) => ({
    name: t.name,
    image: t.image,
    role: genderRole("Vertrauenslehrer*in", t.anrede),
  }));

// Mitglieder der Schuelervertretung -- eigener optionaler "SV"-Tab im Sheet
// (siehe google-apps-script/Code.gs, readSV_). Der Cast faengt ab, dass das
// Feld fehlt, solange der Tab im Sheet noch nicht angelegt bzw. das
// Apps-Script noch nicht neu bereitgestellt wurde.
export const svMembers = (
  (schoolContent as unknown as { sv?: Array<{ name?: string }> }).sv ?? []
)
  .map((m) => (m.name ?? "").trim())
  .filter(Boolean);

// Beitraege mit gesetztem "Hauptbeitrag"-Feld im Sheet stehen zuerst (in der
// Reihenfolge, wie sie im Sheet stehen), der Rest danach nach Datum absteigend.
export const newsItems = [...schoolContent.news]
  .sort((a, b) => {
    if (a.hauptbeitrag && !b.hauptbeitrag) return -1;
    if (!a.hauptbeitrag && b.hauptbeitrag) return 1;
    if (a.hauptbeitrag && b.hauptbeitrag) return 0;
    return new Date(b.datum).getTime() - new Date(a.datum).getTime();
  })
  .map((n) => ({
    id: n.id,
    title: n.titel,
    date: n.datum,
    category: n.kategorie,
    excerpt: n.teaser,
    fullText: n.volltext,
    image: n.bildUrl || FALLBACK_IMAGE,
    slug: n.slug,
  }));

// Downloads kommen wie News/Lehrer aus dem Sheet (Tab "Downloads", siehe
// google-apps-script/Code.gs readDownloads_). Lehrkraefte tragen dort nur
// Kategorie + Titel + einen ungefaehren Dateinamen ein -- die passende Datei
// wird im Apps-Script-Backend automatisch in einem Drive-Ordner gesucht.
// Reihenfolge der Kategorien ist fest (bestimmt die Spalten-Reihenfolge auf
// /service); ein unbekannter Kategorie-Wert im Sheet landet unter
// "Verschiedenes", damit nichts verloren geht.
const DOWNLOAD_CATEGORIES = [
  "Formulare & Anmeldung",
  "Schulprogramm & Ordnungen",
  "WU & Wahlunterricht",
  "Verschiedenes",
];

const downloadRows = (
  (schoolContent as unknown as {
    downloads?: Array<{
      kategorie?: string;
      titel?: string;
      typ?: string;
      url?: string;
      gefunden?: boolean;
      reihenfolge?: number;
    }>;
  }).downloads ?? []
).filter((d) => d.gefunden && d.url && d.titel);

export const downloadGroups = DOWNLOAD_CATEGORIES.map((title) => ({
  title,
  items: downloadRows
    .filter((d) => (d.kategorie && DOWNLOAD_CATEGORIES.includes(d.kategorie) ? d.kategorie === title : title === "Verschiedenes"))
    .sort((a, b) => (a.reihenfolge ?? 0) - (b.reihenfolge ?? 0))
    .map((d) => ({ name: d.titel as string, type: d.typ || "DATEI", href: d.url as string })),
}));

// Essensplan kommt wie News/Lehrer aus dem Sheet, aber aus einem eigenen Tab
// "Essensplan" (siehe google-apps-script/Code.gs readMensa_): dort wird die
// woechentliche Datei des Caterers unveraendert hineinkopiert, das
// Apps-Script liest die Kopfzeile (Wochentage) und die Gerichte-Kategorien
// direkt aus dieser Kopie aus. Der Cast faengt ab, dass das Feld fehlt,
// solange Code.gs noch nicht mit readMensa_ neu bereitgestellt wurde.
export interface MensaKomponente {
  text: string;
  codes: string[];
  // Vom Caterer gruen hervorgehobene Hauptkomponente (DGE-Qualitaetsstandard).
  dge?: boolean;
}

export interface MensaGericht {
  kategorie: string;
  name: string;
  codes: string[];
  komponenten: MensaKomponente[];
  naehrwerte: string;
}

export interface MensaTag {
  tag: string;
  datum: string;
  gerichte: MensaGericht[];
}

export interface MensaLegendeEintrag {
  code: string;
  text: string;
}

const mensaRaw = (
  schoolContent as unknown as {
    mensa?: {
      woche?: string;
      kw?: string;
      tage?: MensaTag[];
      hinweise?: string[];
      legende?: { zusatzstoffe?: MensaLegendeEintrag[]; allergene?: MensaLegendeEintrag[] };
    };
  }
).mensa;

export const mensaPlan = {
  woche: mensaRaw?.woche ?? "",
  kw: mensaRaw?.kw ?? "",
  tage: mensaRaw?.tage ?? [],
  hinweise: mensaRaw?.hinweise ?? [],
  legende: {
    zusatzstoffe: mensaRaw?.legende?.zusatzstoffe ?? [],
    allergene: mensaRaw?.legende?.allergene ?? [],
  },
};

// Echte Unterrichtszeiten (60-Minuten-Zeitstunden), Quelle: alte Schul-Website
export const scheduleData = [
  { period: "1. Stunde", time: "08:15 – 09:15 Uhr" },
  { period: "2. Stunde", time: "09:15 – 10:20 Uhr" },
  { period: "Frühstückspause", time: "10:20 – 10:45 Uhr" },
  { period: "3. Stunde", time: "10:45 – 11:45 Uhr" },
  { period: "4. Stunde", time: "11:45 – 12:50 Uhr" },
  { period: "Mittagspause", time: "12:50 – 13:35 Uhr", note: "Mo, Mi, Do" },
  { period: "5. Stunde", time: "13:35 – 14:35 Uhr" },
  { period: "6. Stunde", time: "14:35 – 15:40 Uhr", note: "Ganztag: Mo, Mi, Do" },
];

// Kurzstundenraster (z. B. bei extremer Witterung oder Veranstaltungen)
export const kurzstundenData = [
  { period: "1. Stunde", time: "08:15 – 09:00 Uhr" },
  { period: "2. Stunde", time: "09:00 – 09:50 Uhr" },
  { period: "Pause", time: "09:50 – 10:00 Uhr" },
  { period: "3. Stunde", time: "10:00 – 10:45 Uhr" },
  { period: "4. Stunde", time: "10:45 – 11:35 Uhr" },
  { period: "Pause", time: "11:35 – 12:05 Uhr" },
  { period: "5. Stunde", time: "12:05 – 12:50 Uhr" },
];

// Sekretariat – Öffnungszeiten (zentrale Anlaufstelle)
export const sekretariatInfo = {
  hours: [
    { day: "Montag", time: "07:30 – 13:30 Uhr" },
    { day: "Dienstag", time: "07:30 – 13:00 Uhr" },
    { day: "Mittwoch & Donnerstag", time: "07:30 – 15:45 Uhr" },
    { day: "Freitag", time: "07:30 – 13:00 Uhr" },
    { day: "Samstag & Sonntag", time: "Geschlossen" },
  ],
};

// Alle Faecher, die im Sheet tatsaechlich einer Lehrkraft zugeordnet sind —
// daraus entstehen die Filter-Buttons auf der Kollegium-Seite. Ein neu
// eingetragenes Fach erscheint automatisch, ohne Code-Aenderung.
export const subjects = collectSubjects(preparedTeachers.map((t) => t.subjects));
