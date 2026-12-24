# Roadmap

What version 1 leaves out, roughly in order of use. Pick one and open an issue before you start, so nobody does the same work twice.

## Next

- **Drafts.** Keep the page in the browser between visits, only when the visitor asks for it, with a button that deletes it.
- **More for the AI.** A grammar check, a summary written from the page, a version tailored to a job advert, and likely interview questions. The prompts and the check for invented facts are in `src/lib/assistant`.
- **More safe rewrites.** Every new pattern needs a line in `tests/fixtures/lines/lines.txt` and must pass `tests/replacements.test.ts`.
- **Hindi, Telugu and other scripts in the PDF.** The Word file can already show them. The PDF needs more fonts.

## Later

- Writing rules for other languages. Today they only know English.
- A cover letter that is marked up in the same way.
- More styles for the clean copy.
- Scanned pages, read with text recognition in the browser.
- The rest of the graphite section on the start page: scenes for tables, text boxes and headings, and a transition that shades the red page over with soft pencil.
