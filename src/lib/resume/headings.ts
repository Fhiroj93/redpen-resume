import type { TextLine } from "../documents/read-document";
import { BULLET } from "./words";

/** The names people give to the parts of a résumé. */

export type SectionKind =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "achievements"
  | "publications"
  | "volunteering"
  | "languages"
  | "interests"
  | "references"
  | "contact"
  | "other";

const HEADINGS: Record<Exclude<SectionKind, "other">, string[]> = {
  summary: ["summary", "professional summary", "career summary", "profile", "professional profile", "about", "about me", "objective", "career objective", "personal statement", "executive summary", "overview", "career profile", "professional overview", "career overview", "about myself", "who i am", "profile summary", "summary of qualifications", "career goal", "career goals", "professional objective", "job objective", "profil", "resumen", "perfil", "uber mich", "a propos", "profilo", "profiel"],
  experience: ["experience", "work experience", "professional experience", "employment", "employment history", "work history", "career history", "internship", "internships", "internship experience", "relevant experience", "industry experience", "experience and internships", "work profile", "professional background", "experience summary", "organizational experience", "organisational experience", "employment details", "employment record", "career experience", "work experiences", "internship details", "industrial training", "training and internships", "internships and training", "job experience", "previous experience", "professional experiences", "work", "career", "clinical experience", "teaching experience", "berufserfahrung", "experience professionnelle", "experiences professionnelles", "experiencia", "experiencia laboral", "experiencia profesional", "experiencia profissional", "esperienza professionale", "esperienze lavorative", "werkervaring", "praktika"],
  education: ["education", "academic background", "academics", "academic qualifications", "educational qualifications", "education and training", "qualifications", "academic details", "educational background", "educational qualification", "academic qualification", "academic profile", "academic record", "scholastic record", "education details", "educational details", "education qualification", "academic credentials", "academic history", "academia", "ausbildung", "bildung", "studium", "formation", "educacion", "formacion", "formacion academica", "formacao", "educacao", "istruzione", "opleiding"],
  skills: ["skills", "technical skills", "key skills", "core skills", "core competencies", "skills and tools", "skill set", "skills summary", "technologies", "tech stack", "technical expertise", "areas of expertise", "expertise", "tools and technologies", "technical proficiency", "top skills", "skills and expertise", "skills and technologies", "strengths", "key strengths", "personal strengths", "soft skills", "personal skills", "interpersonal skills", "it skills", "computer skills", "software skills", "technical skill set", "skills and abilities", "professional skills", "core competence", "key competencies", "competencies", "tools", "technical knowledge", "computer proficiency", "clinical skills", "kenntnisse", "fahigkeiten", "competences", "habilidades", "competencias", "competenze", "vaardigheden"],
  projects: ["projects", "academic projects", "personal projects", "key projects", "project experience", "selected projects", "side projects", "project work", "open source", "open source contributions", "project", "project details", "projects undertaken", "mini projects", "mini project", "major project", "major projects", "final year project", "academic project", "college projects", "project summary", "projekte", "projets", "proyectos", "projetos", "progetti"],
  certifications: ["certifications", "certificates", "licenses and certifications", "courses", "certifications and courses", "courses and certifications", "training", "trainings", "professional development", "certification", "courses and training", "workshops", "workshops attended", "seminars", "workshops and seminars", "registration", "registrations", "professional registration", "professional registrations", "council registration", "registration and licensure", "licensure", "licences", "licenses", "licences and certifications", "zertifikate", "certificaciones"],
  achievements: ["achievements", "awards", "honors", "honours", "awards and achievements", "accomplishments", "honors and awards", "achievements and awards", "honors awards", "key achievements", "extracurricular achievements", "awards and honors", "awards and honours", "academic achievements", "honours and awards", "rewards and recognition", "awards and recognition", "recognition", "scholarships"],
  publications: ["publications", "research", "research experience", "papers", "patents"],
  volunteering: ["volunteering", "volunteer experience", "volunteer work", "community service", "leadership", "extracurricular activities", "extra curricular activities", "activities", "positions of responsibility", "leadership and activities", "co curricular activities", "extracurriculars", "extra curricular", "extracurricular", "co curricular", "extra curricular activity", "positions held", "position of responsibility", "social work", "nss", "volunteer"],
  languages: ["languages", "languages known", "language skills", "language", "language proficiency", "known languages", "linguistic skills", "sprachen", "langues", "idiomas", "lingue", "talen"],
  interests: ["interests", "hobbies", "hobbies and interests", "interests and hobbies", "area of interest", "areas of interest", "personal interests", "hobby", "interesses", "centres d interet", "intereses", "interessi"],
  references: ["references", "declaration", "reference", "referees"],
  contact: ["contact", "contact information", "contact details", "personal details", "personal information", "personal profile", "personal data", "personal detail", "personal particulars", "bio data", "contact me", "contact info", "get in touch", "kontakt", "contacto"],
};

const HEADING_LOOKUP = new Map<string, SectionKind>(
  (Object.entries(HEADINGS) as [SectionKind, string[]][]).flatMap(([kind, names]) => names.map((name) => [name, kind] as const)),
);

/** "Expérience" and "Formação" lose their accents, so one plain spelling in the list is enough. */
function plainWords(raw: string): string {
  const words = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Some templates space out the letters of a heading: "E X P E R I E N C E".
  return /^(?:\w ){3,}\w$/.test(words) ? words.replace(/ /g, "") : words;
}

/** The kind of a heading that is written exactly as in the list above. */
export const knownHeading = (text: string): SectionKind | undefined => HEADING_LOOKUP.get(plainWords(text));

export function headingKind(line: Pick<TextLine, "text" | "bold" | "size">, bodySize: number): SectionKind | null {
  const raw = line.text.replace(BULLET, "").trim();
  if (raw.length > 48 || /[.!?]$/.test(raw)) return null;
  const joined = plainWords(raw);
  const exact = HEADING_LOOKUP.get(joined);
  // A wrapped sentence can end with a line that only says "training". Headings start with a capital.
  if (exact && (line.bold || !/^\p{Ll}/u.test(raw))) return exact;
  const stands = raw === raw.toUpperCase() || line.bold || line.size > bodySize * 1.12;
  if (!stands || joined.split(" ").length > 5 || /\d{4}/.test(raw)) return null;
  for (const [name, kind] of HEADING_LOOKUP) {
    if (name.length > 5 && (joined.startsWith(`${name} `) || joined.endsWith(` ${name}`))) return kind;
  }
  return raw === raw.toUpperCase() && /[A-Z]{4}/.test(raw) && line.size > bodySize * 1.05 ? "other" : null;
}

/** The size of most of the text. */
export function typicalSize(lines: TextLine[]): number {
  const weights = new Map<number, number>();
  for (const line of lines) {
    const size = Math.round(line.size * 2) / 2;
    weights.set(size, (weights.get(size) ?? 0) + line.text.length);
  }
  return [...weights].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11;
}
