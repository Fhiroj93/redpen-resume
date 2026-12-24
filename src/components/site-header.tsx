import Link from "next/link";
import { site } from "@/config/site";
import { Lamp } from "./lamp";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label={`${site.name}, start page`}>
        {site.name}
      </Link>
      <nav className="site-nav" aria-label="Site">
        <Link href="/#marks" className="is-extra">
          The marks
        </Link>
        <Link href="/privacy" className="is-extra">
          Privacy
        </Link>
        <a href={site.repo}>GitHub</a>
      </nav>
      <Lamp />
    </header>
  );
}
