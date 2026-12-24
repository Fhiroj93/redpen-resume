import type { FitReport as Report, FitSkill } from "@/lib/review";

/** Every skill the advert names, with the line that proves it or the honest word "missing". */
export function FitReport({ report }: { report: Report }) {
  const groups: [string, FitSkill[]][] = [
    ["They ask for", report.skills.filter((skill) => skill.need === "required")],
    ["Nice to have", report.skills.filter((skill) => skill.need === "nice")],
  ];
  return (
    <div className="fit">
      {report.title && (
        <p>
          The job: <strong>{report.title}</strong>
        </p>
      )}
      {groups.map(
        ([title, skills]) =>
          skills.length > 0 && (
            <div key={title}>
              <h3>{title}</h3>
              <ul>
                {skills.map((skill) => (
                  <li key={skill.name} data-state={skill.state}>
                    <strong>{skill.written}</strong>
                    <span>{explain(skill)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
    </div>
  );
}

function explain({ state, yours, proof }: FitSkill): string {
  if (state === "missing") return "missing";
  if (state === "implied") return `not written, but you use ${yours}. Name it too`;
  const other = yours ? `, you write “${yours}”` : "";
  return state === "listed" ? `only in your skills list${other}` : `“${shorten(proof?.text ?? "")}”${other}`;
}

const shorten = (text: string) => (text.length > 64 ? `${text.slice(0, 60).trimEnd()}…` : text);
