"use client";

import { useAiConnect } from "@/lib/ai/session";
import { AiConnect } from "./ai-connect";
import { report, type Assistant } from "./use-assistant";

interface Props {
  assistant: Assistant;
  /** True while the form for the key is open. */
  isOpen: boolean;
  onOpen: (open: boolean) => void;
}

/** The visitor's own AI. An extra for people who have a key, below everything that works without one. */
export function AiPanel({ assistant, isOpen, onOpen }: Props) {
  const connect = useAiConnect();
  const { provider, work } = assistant;
  const { session, models } = connect;
  const isBusy = work.state === "busy";
  const options = models.some((model) => model.id === session?.model) || !session ? models : [{ id: session.model, label: session.model }, ...models];

  return (
    <section className="ai" aria-labelledby="ai-title">
      <h2 id="ai-title">Your own AI</h2>
      {!session && !isOpen && (
        <>
          <p>Everything above works without AI. If you have an API key, a model can also rewrite one line or edit the whole page. You decide about every change.</p>
          <button type="button" className="text-button" onClick={() => onOpen(true)}>
            Connect with my key
          </button>
        </>
      )}
      {!session && isOpen && <AiConnect connect={connect} onClose={() => onOpen(false)} />}
      {session && (
        <>
          <p>
            Connected to {provider}
            {options.length > 1 ? (
              <>
                , with{" "}
                <select aria-label="Model" value={session.model} onChange={(event) => connect.chooseModel(event.target.value)}>
                  {options.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              `, with ${session.model}.`
            )}
          </p>
          <p>
            “Edit the whole page” sends your page to {provider}, without your name and contact lines. To rewrite one line, click it and use “Rewrite this line”. That sends the line and the job it belongs to.
          </p>
          {!isBusy && (
            <button type="button" className="button" onClick={assistant.editPage}>
              Edit the whole page
            </button>
          )}
          {isBusy && (
            <button type="button" className="button" onClick={assistant.stop}>
              Stop
            </button>
          )}{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => {
              assistant.stop();
              connect.disconnect();
            }}
          >
            Forget key
          </button>
        </>
      )}
      <p className="ai-report" role={work.state === "failed" ? "alert" : "status"} data-busy={isBusy || undefined}>
        {report(work)}
      </p>
    </section>
  );
}
