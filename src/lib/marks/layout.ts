/** Decides where the notes in the margin go. Each wants to stand next to its line, but they must not cover each other. */

export interface NoteBox {
  /** Where the note would like its top to be. */
  wanted: number;
  height: number;
}

/**
 * Returns the top of each note. Notes keep their order. The open note stays exactly next to its line
 * and the others make room for it, above and below.
 */
export function placeNotes(notes: NoteBox[], open = -1, gap = 10): number[] {
  const tops = notes.map((note) => note.wanted);
  const start = Math.max(0, open);
  for (let index = start + 1; index < notes.length; index++) tops[index] = Math.max(notes[index].wanted, tops[index - 1] + notes[index - 1].height + gap);
  for (let index = start - 1; index >= 0; index--) tops[index] = Math.min(notes[index].wanted, tops[index + 1] - gap - notes[index].height);
  // Making room upwards can push the first notes off the page. Then everything moves down.
  let edge = 0;
  for (let index = 0; index < notes.length && tops[index] < edge; index++) {
    tops[index] = edge;
    edge += notes[index].height + gap;
  }
  return tops;
}
