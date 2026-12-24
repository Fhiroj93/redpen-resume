/**
 * Weak ways to start a line. An editor strikes the opening and starts with the real verb.
 *
 * kind "drop":  the real verb is hiding behind the opening. "Responsible for managing" -> "Managed".
 * kind "share": same, but the person may have done only a part, so we ask before claiming all of it.
 * kind "ask":   nobody can tell what was done. We offer verbs that fit, or only ask.
 * kind "learn": what was learned is not work. We ask what was made with it.
 */
export interface Opening {
  kind: "drop" | "share" | "ask" | "learn";
  /** Spellings of the opening, in lower case. The longest match wins. */
  words: string[];
  note: string;
  why: string;
}

export const OPENINGS: Opening[] = [
  {
    kind: "drop",
    words: ["was responsible for", "am responsible for", "mainly responsible for", "primarily responsible for", "solely responsible for", "fully responsible for", "also responsible for", "responsible for", "responsible to", "was responsible to", "responsible in", "responsibilities included", "responsibilities include", "my responsibilities included", "my responsibilities include", "key responsibilities included", "duties included", "duties include", "my duties included", "tasked with", "was tasked with", "entrusted with", "was entrusted with", "accountable for", "in charge of", "was in charge of", "looking after", "given the responsibility of", "was given the responsibility of", "assigned to", "was assigned to", "had to", "my role was to", "my role is to", "role was to", "my job was to", "various duties including", "various duties such as", "various tasks including", "various tasks such as", "various responsibilities including", "various responsibilities such as", "various activities including", "performed various duties including", "performed various tasks including", "performed various duties such as", "performed various tasks such as", "handled various duties including", "handled various tasks including", "other duties including"],
    note: "Start with what you did",
    why: "This says it was your job. It does not say you did it. Start with the verb that comes after it.",
  },
  {
    kind: "share",
    words: ["involved in", "was involved in", "actively involved in", "involved with", "participated in", "actively participated in", "took part in", "was part of the team that", "part of the team that", "was part of a team that", "part of a team that", "member of the team that", "member of a team that", "engaged in", "contributed to", "contributed in", "helped in", "helped to", "helped with", "helped out with", "helped", "assisted in", "assisted with", "assisted to", "assisted", "aided in", "supported in", "supported the team in", "helped the team in", "helped the team to", "helped the team with", "helped the team"],
    note: "What was your part?",
    why: "This hides which part was yours. Name the piece you did yourself, even if it was small.",
  },
  {
    kind: "ask",
    words: ["worked on", "working on", "work on", "worked with", "worked in", "worked for", "worked closely with", "worked directly with", "worked closely in", "worked upon", "have worked on", "handled the work of", "dealt with", "did", "was working on", "worked"],
    note: "What did you do?",
    why: "Twenty people can work on the same thing. Say what you did to it with your own hands.",
  },
  {
    kind: "learn",
    words: ["learned about", "learnt about", "learned", "learnt", "gained knowledge of", "gained knowledge in", "gained knowledge about", "gained experience in", "gained experience with", "gained hands-on experience in", "gained hands on experience in", "gained hands-on experience with", "gained exposure to", "got exposure to", "got hands-on experience in", "got experience in", "exposure to", "exposed to", "was exposed to", "acquired knowledge of", "acquired knowledge in", "studied about", "got to know about", "got knowledge of", "understood", "familiarized with", "familiarised with", "knowledge of", "good knowledge of", "have knowledge of", "having knowledge of", "having experience in"],
    note: "And did what with it?",
    why: "Learning is for you. The reader wants to know what you can do with it now.",
  },
];

/** "Worked on site", "Worked in shifts" and "Worked as a volunteer" say where, when and as what. That is not a weak opening. */
export const NOT_WEAK = /^(?:as|under|at|from|till|until|hard|overtime|extra|full|part|remotely|alone|independently|on ?site|site|call|rotation(?:al)?(?: shifts?)?|shifts?|night shifts?|weekends|contract|deputation|probation|up to)\b/i;

/** When nobody can know what was done: a question that fits what the line talks about. The first match wins. */
export const PART_QUESTIONS: { when: RegExp; ask: string }[] = [
  { when: /\b(?:hackathon|ideathon|code ?fest)\b/i, ask: "What did you build in that time, and how far did you get?" },
  { when: /\b(?:tournament|competitions?|contests?|olympiad|quiz|sports?|match(?:es)?|championship|race|cricket|football|kabaddi|chess|athletics)\b/i, ask: "How far did you get? A place or a round says more than taking part." },
  { when: /\b(?:camps?|drives?|ngo|donation|nss|ncc|charity)\b/i, ask: "What did you do there, and for how many people?" },
  { when: /\b(?:workshops?|seminars?|trainings?|courses?|webinars?|boot ?camps?|conferences?)\b/i, ask: "What can you do now that you could not do before?" },
  { when: /\bopen source\b/i, ask: "Which project was it, and what did you change in it?" },
  { when: /\bprojects?\b/i, ask: "What did the project make or change? Start with that." },
  { when: /\bmeetings?\b/i, ask: "What did you do in them? Lead them, write the notes, present something?" },
  { when: /\bsocial media\b/i, ask: "What did you post, where, and how many people saw it?" },
  { when: /\bsales\b/i, ask: "What did you sell, to whom, and how much?" },
  { when: /\b(?:testing|qa)\b/i, ask: "What did you test, and what did you find?" },
  { when: /\b(?:teams?|colleagues|departments?|staff|engineers|developers|designers|doctors|nurses|families|manager)\b/i, ask: "What did you do yourself? Start with that, and name the others after it." },
  { when: /\b(?:environment|agile|scrum|shifts?|remote)\b/i, ask: "What did you do there every day? Start with that." },
];
export const ANY_PART = "What exactly did you do? Start the line with that word.";
export const LEARN_QUESTION = "What did you make or do with it? One small thing is enough.";
/** For "Learnt teamwork and time management". */
export const QUALITY = /\b(?:team ?work|management|communication|leadership|discipline|patience|confidence|punctuality|co-?operation|adaptability)\b/i;
export const QUALITY_QUESTION = "When did you need it? One example says more than the word.";
