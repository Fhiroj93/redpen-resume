import { Pencilled } from "@/components/pencilled";
import { site } from "@/config/site";
import { handText } from "@/lib/marks/hand-text";
import type { ProofMark } from "@/lib/motion/proof";

interface Row {
  /** A line as people really write it. */
  line: string;
  /** The words the pencil marks. For a caret: the words after which something is missing. */
  words: string;
  shape: ProofMark["shape"];
  /** Written above the line. */
  insert?: string;
  /** Written next to the line. */
  hand?: string;
  name: string;
  why: string;
}

const STATEMENT = { line: "We are able to find weak words and tell you why.", cut: "are able to" };

const ROWS: Row[] = [
  { line: "Responsible for testing the payment page", words: "Responsible for testing", shape: "strike", insert: "Tested", name: "Cut and replace.", why: "A duty says what you were given. A verb says what you did: “Tested the payment page”." },
  { line: "Computer science graduate and hardworking team player", words: "and hardworking team player", shape: "strike", name: "Cut.", why: "Anyone can say this about themselves, so it proves nothing. Let a line about your work show it." },
  { line: "Improved the speed of the college website", words: "Improved the speed", shape: "underline", hand: "By how much?", name: "A fact is missing.", why: "Seconds, marks, people, rupees. One honest number does more than three adjectives." },
  { line: "Answered 40 calls at the help desk", words: "Answered 40 calls", shape: "caret", insert: "a day", name: "Add words.", why: "Forty in a day and forty in a year are two different jobs." },
  { line: "Worked with various tools and technologies", words: "various tools and technologies", shape: "wave", hand: "Which ones?", name: "Too vague.", why: "Name them. People search for “Excel” or “React”, and nobody searches for “various”." },
  { line: "rockstar.rahul@example.com", words: "rockstar.rahul", shape: "circle", hand: "Just your name", name: "Look at this again.", why: "Your address is read before your work. A plain one lets the work speak." },
  { line: "Cut the monthly report from two days to three hours", words: "Cut the monthly report from two days to three hours", shape: "tick", hand: "Good line", name: "Leave it alone.", why: "A verb, the work and the result. A strict editor also says when something is right." },
];

const marks: ProofMark[] = [
  { id: "statement", shape: "strike", loop: false, anchors: [{ block: "statement", from: STATEMENT.line.indexOf(STATEMENT.cut), to: STATEMENT.line.indexOf(STATEMENT.cut) + STATEMENT.cut.length }] },
  ...ROWS.map(({ line, words, shape, insert }, index) => {
    const end = line.indexOf(words) + words.length;
    return { id: `row-${index}`, shape, loop: shape === "strike" && !insert, anchors: [{ block: `row-${index}`, from: shape === "caret" ? end : line.indexOf(words), to: end }] };
  }),
];

/** The red page: what each mark means, shown on lines that are corrected with a white pencil while you read. */
export function MarksChart() {
  return (
    <Pencilled marks={marks} ink="--on-red" pencil="white" className="red-page" id="marks" labelledBy="marks-title">
      <h2 id="marks-title" className="red-say" data-block="statement">
        {STATEMENT.line}
      </h2>
      <ul className="chart">
        {ROWS.map(({ line, hand, name, why, insert }, index) => (
          <li key={line} data-roomy={insert ? "" : undefined}>
            <p className="chart-line" data-block={`row-${index}`}>
              {line}
            </p>
            {hand && (
              <p className="chart-hand" data-note={`row-${index}`}>
                <span data-written>{handText(hand)}</span>
              </p>
            )}
            <p className="chart-why">
              <strong>{name}</strong> {why}
            </p>
          </li>
        ))}
      </ul>
      {ROWS.map(({ insert }, index) =>
        insert ? (
          <span key={insert} className="insert" data-insert={`row-${index}`} data-part={0} aria-hidden="true">
            {handText(insert)}
          </span>
        ) : null,
      )}
      <div className="red-end">
        <p>Your page also gets five scores. They are estimates, and each one opens to show what was counted. No website can know what a company’s own software does with your file, and this one does not pretend to.</p>
        <p>
          Every rule is open. <a href={`${site.repo}/tree/main/src/lib/review`}>Read them on GitHub</a>, and if one is wrong, tell us.
        </p>
      </div>
    </Pencilled>
  );
}
