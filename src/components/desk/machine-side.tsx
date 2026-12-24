import type { Desk } from "@/lib/desk/state";
import { fieldsFound } from "@/lib/desk/machine";

/** What a program would fill into its form, and what stands in its way. */
export function MachineSide({ desk }: { desk: Desk }) {
  const { machine } = desk.review.scores;
  const fields = fieldsFound(desk.review, desk.sheet);
  const missing = fields.filter((field) => !field.value).length;
  const problems = machine.checks.filter((check) => check.got < check.max);
  return (
    <div className="machine-side">
      <h1>{missing ? `${fields.length - missing} of ${fields.length} found` : "All found"}</h1>
      <p>A program that sorts applications fills a form like this one from your file.</p>
      <dl className="fields">
        {fields.map(({ name, value }) => (
          <div key={name} data-missing={!value || undefined}>
            <dt>{name}</dt>
            <dd>{value ?? "not found"}</dd>
          </div>
        ))}
      </dl>
      {problems.length > 0 && (
        <>
          <h2>What gets in the way</h2>
          <ul className="checks">
            {problems.map((check) => (
              <li key={check.id}>
                <span className="check-points">
                  {check.got}
                  <span> / {check.max}</span>
                </span>
                <span>
                  <strong>{check.title}</strong> {check.detail}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {machine.later !== undefined && <p>The copy you download here has one column and no tables, so there this score is {machine.later}.</p>}
      <p>This is how our own reader sees the file. Every employer’s software works differently.</p>
    </div>
  );
}
