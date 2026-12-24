/**
 * Questions that help someone find a number or a result. A recruiter would ask the same thing on the phone.
 * The first one that fits the line wins. They are used when no rule knows a safe place for a [number].
 *
 * when: words that show what the line is about
 * ask:  the question in the note
 * hand: the same question in a few words, written on the page
 */
export interface NumberQuestion {
  when: RegExp;
  ask: string;
  hand: string;
}

export const NUMBER_QUESTIONS: NumberQuestion[] = [
  { when: /^(?:test|check|inspect|review|audit)(?:ed)?\b/i, ask: "What did you find, and how many of them were fixed?", hand: "found what?" },
  { when: /\b(?:speed|performance|load(?:ing)? time|latency|faster|slow|optimi[sz]ed?|sped up|response time)\b/i, ask: "How long did it take before, and how long after?", hand: "from what to what?" },
  { when: /\bautomat(?:ed?|ing|ion)\b/i, ask: "How many hours does it save, and for whom?", hand: "saves how long?" },
  { when: /\b(?:campaigns?|social media|posts?|followers|seo|ads?|newsletters?|content|blogs?)\b/i, ask: "How many people did it reach, or how much did it grow?", hand: "how many people?" },
  { when: /\b(?:test cases?|unit tests?|tests)\b/i, ask: "How many tests, and what did they catch?", hand: "how many?" },
  { when: /\bpatients?\b/i, ask: "How many patients in a normal shift?", hand: "how many a shift?" },
  { when: /\b(?:customers?|clients?|guests?|shoppers|visitors|complaints|calls)\b/i, ask: "How many in a normal day or week?", hand: "how many a day?" },
  { when: /\b(?:bugs?|defects?|issues?|tickets?|incidents?)\b/i, ask: "How many, over what time?", hand: "how many?" },
  { when: /\b(?:students?|pupils|learners|class(?:es)?|batch(?:es)?|classroom)\b/i, ask: "How many students, and how did they do?", hand: "how many?" },
  { when: /\b(?:invoices?|ledgers?|vouchers?|gst|tax|tds|returns?|payroll|reconcil\w+|audits?|accounts?|billing|bank)\b/i, ask: "How many a month, for how many companies, or worth how much?", hand: "how many a month?" },
  { when: /\b(?:reports?|dashboards?|presentations?)\b/i, ask: "Who reads it, how often, and what do they decide with it?", hand: "who used it?" },
  { when: /\b(?:sales(?! (?:team|staff|manager|department|executive))|sold|revenue|targets?|leads?|deals?|dealers?|quota|conversions?)\b/i, ask: "What was the target, and how much of it did you reach?", hand: "how much?" },
  { when: /\b(?:team|members|interns|juniors|staff|engineers|executives|volunteers)\b/i, ask: "How many people?", hand: "how many people?" },
  { when: /\b(?:events?|fests?|workshops?|seminars?|competitions?|hackathons?|meetups?|conferences?)\b/i, ask: "How many people came?", hand: "how many came?" },
  { when: /\b(?:data|records?|datasets?|images|rows|samples)\b/i, ask: "How much data was it, and how good was the result?", hand: "how much data?" },
  { when: /\b(?:cost|costs|budgets?|expenses|savings?|spend)\b/i, ask: "How much money, or what part of the total?", hand: "how much?" },
  { when: /\b(?:projects?|sites?|buildings?|drawings|models|machines?|units|parts|products?|stock|inventory|orders?)\b/i, ask: "How many, and how long did it take?", hand: "how many?" },
  { when: /\b(?:websites?|web ?apps?|apps?|applications?|platforms?|portals?|pages?|modules?|apis?|features?|systems?|tools?|front ?end|back ?end)\b/i, ask: "Who uses it, and how many of them are there? If nobody yet, what can it do that others cannot?", hand: "who uses it?" },
];

/** Used when nothing above fits. */
export const ANY_QUESTION: NumberQuestion = {
  when: /./,
  ask: "What changed because of this? How many, how often, how much faster?",
  hand: "what changed?",
};

/** Things that can go up or down, so "by [number]%" makes sense behind them. Nobody improves a user interface by 20%. */
export const MEASURES = /\b(?:speed|times?|costs?|sales|revenue|turnover|profits?|expenses|spend(?:ing)?|traffic|attendance|productivity|efficiency|accuracy|conversions?|waste|wastage|scrap|errors|delays|complaints|downtime|footfall|engagement|output|bounce rate|rates?|rejections?|defects|followers|subscribers|members(?:hip)?|scores?|marks|retention|coverage|size|memory|latency|usage|infections|falls|accidents|absenteeism|attrition|enrol?lments?|admissions|orders|bookings|reach|leads|throughput|yield|visits|sign-?ups)$/i;
export const CHANGES = new Set("improve reduce increase raise cut lower grow boost decrease shorten lift minimise minimize accelerate enhance".split(" "));

/** Plural words that nobody counts in a résumé. */
export const NOT_COUNTED = new Set("requirements standards guidelines rules goals results deadlines skills needs basics aspects efforts studies trends clothes premises savings earnings funds concepts fundamentals relations relationships signs medicines medications details goods activities operations duties responsibilities communications conditions procedures policies processes strategies instructions norms expectations priorities objectives benefits technologies tools techniques methods practices principles logistics thanks hours minutes times days weeks months years terms means parents tutors systems structures stocks levels materials parts targets ledgers entries costs expenses contents credentials permissions settings statistics metrics".split(" "));

/** How often: "Answered [number] calls a day". The last word of the thing decides. */
export const RATES: Record<string, string> = Object.fromEntries(
  Object.entries({
    "a day": "customers clients guests visitors shoppers calls queries complaints enquiries inquiries emails orders parcels shipments deliveries tickets requests passengers transactions",
    "a shift": "patients",
    "a month": "invoices reports vouchers bills returns payments articles posts videos newsletters quotations receipts statements",
  }).flatMap(([rate, words]) => words.split(" ").map((word) => [word, rate])),
);
/** Only work that repeats has a rate. A designer made 12 posters, not 12 posters a month. */
export const REPEATS = new Set("answer handle serve resolve process prepare check file pack deliver take make monitor care book send receive write publish record enter attend greet welcome assist advise support register dispatch ship sort close reconcile pay clear admit discharge collect issue verify".split(" "));

export const EVENTS = /\b(?:events?|fest|workshop|seminar|webinar|conference|camp|exhibition|competition|hackathon|tournament|meetup|quiz|drive|training|training session|talk|festival|day)$/i;
export const HOLDS = new Set("organise organize conduct host plan run hold arrange lead coordinate".split(" "));
export const SOFTWARE = /\b(?:website|web ?app|app|application|platform|portal|system|tool|dashboard|game|chatbot|bot|plugin|extension|site)$/i;
export const MAKES = new Set("build develop create design launch make code program ship release publish".split(" "));
