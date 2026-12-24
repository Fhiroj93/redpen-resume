import Link from "next/link";
import { contactLinks, site } from "@/config/site";

/** The last page of the manuscript. "- 30 -" is how newspaper editors mark the end of a story. */
export function SiteFooter() {
  return (
    <footer className="colophon">
      <p className="colophon-end" aria-hidden="true">
        - 30 -
      </p>
      <div className="colophon-text">
        <p>Editors at newspapers write “30” under a story to say that it ends here.</p>
        <p>
          {site.name} was made by <a href={site.author.github}>{site.author.name}</a>, who teaches at {site.author.brand}. It is free, open source and under the{" "}
          <a href={`${site.repo}/blob/main/LICENSE`}>MIT licence</a>.
        </p>
      </div>
      <nav className="colophon-links" aria-label="Contact and links">
        <ul>
          {contactLinks.map(({ label, href }) => (
            <li key={label}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
        <ul>
          <li>
            <a href={site.repo}>Source code</a>
          </li>
          <li>
            <a href={`${site.repo}/issues`}>Report a problem</a>
          </li>
          <li>
            <Link href="/privacy">Privacy</Link>
          </li>
        </ul>
      </nav>
    </footer>
  );
}
