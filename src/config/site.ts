/** Everything you need to change to make this project your own is in this file. */
export const site = {
  name: "Redpen",
  title: "Redpen: your résumé, marked up by a strict editor",
  description: "Free résumé and ATS checker. See which words are weak, why, and what to write instead. It runs in your browser.",
  /** The address of the live site, used for link previews and the sitemap. */
  url: "https://redpen-resume.vercel.app",
  repo: "https://github.com/Fhiroj93/redpen-resume",
  author: {
    name: "Fhiroj Shaik",
    brand: "Learn with Fhiroj",
    github: "https://github.com/Fhiroj93",
    email: "fhirojshaik231@gmail.com",
    courses: "https://learn-with-fhiroj-courses.netlify.app/",
    youtube: "https://www.youtube.com/@lwf_123f",
    instagram: "https://www.instagram.com/learn.with.fhiroj/",
  },
} as const;

export const contactLinks = [
  { label: "GitHub", href: site.author.github },
  { label: "Email", href: `mailto:${site.author.email}` },
  { label: "Free AI courses", href: site.author.courses },
  { label: "YouTube", href: site.author.youtube },
  { label: "Instagram", href: site.author.instagram },
] as const;
