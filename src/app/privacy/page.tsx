import type { Metadata } from "next";
import { Pencilled } from "@/components/pencilled";
import { site } from "@/config/site";
import type { ProofMark } from "@/lib/motion/proof";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Your résumé never leaves your browser. What this site keeps, what it does not, and what happens when you connect your own AI.",
  alternates: { canonical: "/privacy" },
};

/** What privacy pages usually say, and what is true here. */
const POINTS = [
  { usual: "We may collect the information you provide.", truth: "Your résumé is opened, marked and saved by your own browser. Nothing is uploaded. There is no account and no database, so there is nothing we could look at." },
  { usual: "Information is retained as long as necessary.", truth: "Close or reload the page and your résumé is gone from it. Download your copy before you leave." },
  { usual: "We use cookies and similar technologies.", truth: "No cookies, no analytics, no adverts. Your browser remembers one thing for us: whether you like the page light or dark." },
  { usual: "Data may be shared with selected partners.", truth: "We have nothing to share. If you connect your own AI, your browser sends the text straight to the provider you chose, without your name and contact lines. From there on, the rules of that provider count, so read them first." },
  { usual: "Credentials are stored securely.", truth: "We do not store your API key at all. It stays in the open tab and is gone when you reload. If you tick “Remember until I close this tab”, it is gone when you close the tab. “Forget key” removes it at once." },
];

const marks: ProofMark[] = POINTS.map(({ usual }, index) => ({ id: `usual-${index}`, shape: "strike", loop: true, anchors: [{ block: `usual-${index}`, from: 0, to: usual.length }] }));

export default function Privacy() {
  return (
    <main className="privacy" id="content" tabIndex={-1}>
      <h1>Your résumé stays with you.</h1>
      <Pencilled marks={marks} className="privacy-points">
        {POINTS.map(({ usual, truth }, index) => (
          <div key={usual}>
            <p className="privacy-usual">
              <s data-block={`usual-${index}`}>{usual}</s>
            </p>
            <p>{truth}</p>
          </div>
        ))}
        <div>
          <p>
            The site is hosted by Vercel. Like every web host, it sees technical data such as your IP address when your browser asks for a page. We do not use it. The code is public, so you can <a href={site.repo}>check all of this</a>, and if something is unclear, <a href={`mailto:${site.author.email}`}>write to us</a>.
          </p>
        </div>
      </Pencilled>
    </main>
  );
}
