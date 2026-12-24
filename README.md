# Redpen

A strict but kind editor for your résumé. Drop in a file and a red pencil marks the weak words on your own page, says why, and shows a better line.

| Light | Dark |
| --- | --- |
| ![Redpen in the light theme: a résumé with red pencil marks and notes in the margin](docs/light.png) | ![The same page in the dark theme, on a desk under a lamp](docs/dark.png) |

**Try it:** https://redpen-resume.vercel.app (free, no account, your file stays on your device)

## What it does

- Reads PDF, Word and plain text files, or text you paste. The sample résumé shows everything in one click.
- Marks the words that weaken a line: duties instead of deeds, missing numbers, vague words, wrong tense, repeated verbs, unclear dates, a nickname as an email address. Each note names the exact words, gives a reason, and offers a better line or asks a question.
- Lets you accept a suggestion, leave it, undo it, or type anywhere on the page. The marks stay on their words.
- Shows the page as a program may read it, so you can see what two columns or a table do to your text.
- Compares the page with a job advert and lists the skills that are asked for but missing.
- Saves a clean copy with one column as PDF or Word in three styles, plus Markdown and the marked-up page itself.
- With your own API key (Google Gemini, OpenAI, Anthropic or any compatible server), it can also write three versions of one line or edit the whole page. You accept or reject every change. Everything else works without a key.

## How it works

Everything runs in the browser. There is no server code.

1. `src/lib/documents` turns the file into text and remembers how it was laid out.
2. `src/lib/resume` finds the sections, jobs, dates, contact details and skills.
3. `src/lib/review` runs the rules. A rule only offers new words when the finished sentence is sure to be correct English. In all other cases it underlines the words and asks a question. `tests/replacements.test.ts` accepts every offer on every sample résumé and checks the result.
4. `src/lib/marks` and `src/lib/motion` draw the pencil strokes on the real words, with the pressure and the overshoot of a hand.
5. `src/lib/export` writes the PDF and the Word file. Tests read both back with the same parser.

### The five scores

| Score | What it counts |
| --- | --- |
| Machine readability | One column, real text, headings programs know, contact details they can find |
| Writing | Strong verbs, numbers, short lines, no empty words, correct spelling |
| Skills | Clear skills, grouped, and shown in use |
| Experience | Order, dates, detail for the newest job, a summary that says something |
| Fit to the job | Only with an advert: which of its skills are on your page |

Each score opens to show the points it gave and why. They are estimates. Every employer's software works differently, and nobody outside a company can know what it does with your file.

## Privacy

Your résumé is never uploaded, there are no cookies and no analytics, and nothing is kept when you close the page. If you connect an AI, the browser talks straight to that provider. The key lives in the open tab only. The details are on the [privacy page](https://redpen-resume.vercel.app/privacy).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/Fhiroj93/redpen-resume.git
cd redpen-resume
corepack enable        # makes pnpm available
pnpm install
pnpm dev               # open http://localhost:3000
```

There are no environment variables to set. Before you send a change, run `pnpm check` (lint, types, unit tests, build). The browser tests run with `pnpm build` and then `pnpm e2e`.

## Put up your own copy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Fhiroj93/redpen-resume)

The name, the links and the address are in `src/config/site.ts`.

## Where things are

```
src/app            pages, styles, fonts, social image
src/components     the first screen, the desk, the red page
src/lib/documents  reads PDF and Word files
src/lib/resume     finds sections, dates and skills
src/lib/sheet      the page as a list of lines, and all edits
src/lib/review     the rules, their word lists and the scores
src/lib/marks      the shapes of the pencil strokes
src/lib/motion     drawing, handwriting, ink and scrolling
src/lib/export     PDF, Word and Markdown
src/lib/ai         talks to the AI providers, with your key
src/lib/assistant  the two AI actions, and the check for invented facts
tests              unit tests and 13 sample résumés
e2e                four browser tests
```

## Good first contributions

- A mark that was wrong on your résumé. Open an issue with the one line and what the pencil said. This helps most.
- More skills and other names for them in `src/lib/resume/skills.ts`.
- A better question for a job you know well, in `src/lib/review/data/questions.ts`.
- Anything from the [roadmap](ROADMAP.md).

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to send a change.

## Licence and author

[MIT](LICENSE). The fonts are free under the [SIL Open Font License](public/fonts/OFL.txt).

Made by [Fhiroj Shaik](https://github.com/Fhiroj93): [free AI courses](https://learn-with-fhiroj-courses.netlify.app/), [YouTube](https://www.youtube.com/@lwf_123f), [Instagram](https://www.instagram.com/learn.with.fhiroj/), [email](mailto:fhirojshaik231@gmail.com).
