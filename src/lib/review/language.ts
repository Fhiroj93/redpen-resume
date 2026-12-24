/** A quick guess at the language, so English rules are not used on a German or Hindi résumé. */

const COMMON_WORDS: Record<string, string> = {
  English: "the and of to in for with on by from as at is was that this an which my",
  German: "und der die das von für mit eine einer ein im den dem auf bei als zur zum nicht oder",
  French: "et de la les des du pour dans une avec sur au aux en par est mes le",
  Spanish: "y de la los las para con una el en del por un como al su más",
  Portuguese: "e de da do das dos para com uma em por um como ao na no",
  Italian: "e di la il per con una del della in dei delle nel come al gli",
  Dutch: "en de het van een voor met in op bij als te aan naar",
  Indonesian: "dan di yang untuk dengan dari pada dalam sebagai ini",
};

const SCRIPTS: [string, RegExp][] = [
  ["Hindi or Marathi", /\p{Script=Devanagari}/gu],
  ["Telugu", /\p{Script=Telugu}/gu],
  ["Tamil", /\p{Script=Tamil}/gu],
  ["Kannada", /\p{Script=Kannada}/gu],
  ["Malayalam", /\p{Script=Malayalam}/gu],
  ["Bengali", /\p{Script=Bengali}/gu],
  ["Gujarati", /\p{Script=Gujarati}/gu],
  ["Punjabi", /\p{Script=Gurmukhi}/gu],
  ["Urdu or Arabic", /\p{Script=Arabic}/gu],
  ["Russian or Ukrainian", /\p{Script=Cyrillic}/gu],
  ["Chinese or Japanese", /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu],
  ["Korean", /\p{Script=Hangul}/gu],
  ["Greek", /\p{Script=Greek}/gu],
];

const LISTS = Object.entries(COMMON_WORDS).map(([language, words]) => [language, new Set(words.split(" "))] as const);

export function detectLanguage(text: string): string {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (!letters) return "English";
  for (const [language, script] of SCRIPTS) {
    if ((text.match(script)?.length ?? 0) > letters * 0.25) return language;
  }
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const scores = LISTS.map(([language, list]) => [language, words.filter((word) => list.has(word)).length] as const);
  const english = scores[0][1];
  const [language, count] = scores.slice(1).reduce((best, item) => (item[1] > best[1] ? item : best));
  // English has to lose clearly. A list of skills has few common words in any language.
  return count > english * 1.4 + 2 ? language : "English";
}
