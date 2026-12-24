import type { Metadata } from "next";
import Link from "next/link";
import { Pencilled } from "@/components/pencilled";
import type { ProofMark } from "@/lib/motion/proof";

export const metadata: Metadata = { title: "This page was cut" };

const LINE = "The page you want is right here.";
const WRONG = "right here";
const marks: ProofMark[] = [{ id: "gone", shape: "strike", loop: false, anchors: [{ block: "gone", from: LINE.indexOf(WRONG), to: LINE.indexOf(WRONG) + WRONG.length }] }];

export default function NotFound() {
  return (
    <main className="lost" id="content" tabIndex={-1}>
      <Pencilled marks={marks} className="lost-text" labelledBy="lost-title">
        <h1 id="lost-title">
          <span aria-hidden="true" data-block="gone">
            {LINE}
          </span>
          <span className="sr-only">This page is gone.</span>
        </h1>
        <span className="insert" data-insert="gone" data-part={0} aria-hidden="true">
          gone
        </span>
        <p>The address may have a typing mistake, or the page was cut. The editor is still at the desk.</p>
        <Link href="/" className="button">
          Go to the start
        </Link>
      </Pencilled>
    </main>
  );
}
