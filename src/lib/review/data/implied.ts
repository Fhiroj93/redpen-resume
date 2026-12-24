/**
 * Knowing the first skill means knowing the others: nobody builds with Django without Python.
 * Used to avoid asking for proof that is already there. The names must be the ones in resume/skills.ts.
 */
export const IMPLIED: Record<string, string[]> = {
  TypeScript: ["JavaScript"],
  React: ["JavaScript", "HTML", "CSS"],
  "React Native": ["React", "JavaScript"],
  "Next.js": ["React", "JavaScript", "HTML", "CSS"],
  Vue: ["JavaScript", "HTML", "CSS"],
  Nuxt: ["Vue", "JavaScript", "HTML", "CSS"],
  Angular: ["TypeScript", "JavaScript", "HTML", "CSS"],
  Svelte: ["JavaScript", "HTML", "CSS"],
  "Tailwind CSS": ["CSS", "HTML"],
  Bootstrap: ["CSS", "HTML"],
  Sass: ["CSS"],
  "Node.js": ["JavaScript"],
  Express: ["Node.js", "JavaScript"],
  NestJS: ["Node.js", "TypeScript", "JavaScript"],
  Django: ["Python"],
  Flask: ["Python"],
  FastAPI: ["Python"],
  pandas: ["Python"],
  NumPy: ["Python"],
  "scikit-learn": ["Python", "Machine learning"],
  TensorFlow: ["Python", "Machine learning"],
  PyTorch: ["Python", "Machine learning"],
  Keras: ["Python", "Machine learning"],
  "Spring Boot": ["Java", "Spring"],
  Spring: ["Java"],
  Hibernate: ["Java"],
  "ASP.NET": ["C#"],
  Laravel: ["PHP"],
  Flutter: ["Dart"],
  SwiftUI: ["Swift"],
  "Jetpack Compose": ["Kotlin"],
  PostgreSQL: ["SQL"],
  MySQL: ["SQL"],
  SQLite: ["SQL"],
  "SQL Server": ["SQL"],
  "Oracle Database": ["SQL"],
  Kubernetes: ["Docker"],
  GitHub: ["Git"],
  GitLab: ["Git"],
  Bitbucket: ["Git"],
  "GitHub Actions": ["GitHub", "Git", "CI/CD"],
  "GitLab CI": ["GitLab", "Git", "CI/CD"],
  Jenkins: ["CI/CD"],
};

/** Some skills are never named in a sentence, but the sentence shows them: whoever looked after 25 patients can do patient care. */
export const SHOWN_BY: [skill: string, words: RegExp][] = [
  ["Patient care", /\bpatients?\b/i],
  ["Medication administration", /\b(?:administer|gave|give|giving)\w*\b.*\b(?:medic\w+|injections?|drugs?|drips?)\b/i],
  ["Customer service", /\b(?:customers?|clients?|guests?|calls)\b/i],
  ["Sales", /\b(?:sold|sales|dealers?|deals?)\b/i],
  ["Accounting", /\b(?:accounts|ledgers?|books|reconcil\w+|invoices)\b/i],
  ["Taxation", /\b(?:gst|tds|tax(?:es)?|returns)\b/i],
  ["Teaching", /\b(?:taught|teach\w*|students|pupils|lessons?)\b/i],
  ["CRM", /\b(?:crm|zendesk|salesforce|hubspot|freshdesk|zoho)\b/i],
];

/** Adds everything a set of skills implies. */
export function withImplied(names: Iterable<string>): Set<string> {
  const all = new Set(names);
  for (const name of [...all]) for (const other of IMPLIED[name] ?? []) all.add(other);
  return all;
}
