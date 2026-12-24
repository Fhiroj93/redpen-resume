"use client";

import { site } from "@/config/site";

/** Shown when a part of the site stops working. The visitor's file is still only on their device. */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="lost" id="content" tabIndex={-1}>
      <section className="lost-text">
        <h1>The pencil broke.</h1>
        <p>Something here stopped working. Your file has not left this device. Trying again often helps. If it does not, please tell us what you did just before.</p>
        <button type="button" className="button" onClick={retry}>
          Try again
        </button>{" "}
        <a className="text-button" href={`${site.repo}/issues`}>
          Report a problem
        </a>
      </section>
    </main>
  );
}
