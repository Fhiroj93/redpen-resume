/**
 * Verbs that say what a person did, grouped by meaning. The groups give the "try another word" suggestions.
 *
 * To add a verb, write it in the right group. Regular forms (tested, testing) are worked out for you.
 * Irregular verbs need their past forms: "write/wrote/written". A star means the last letter doubles: "ship*" gives "shipped".
 * A ^ means it doubles in British spelling only: "model^" gives "modelled" and also accepts "modeled".
 */
export const VERB_GROUPS = {
  make: `build/built/built, create, develop, design, write/wrote/written, code, program*, make/made/made, produce, craft, draft, compose, construct, assemble, engineer, prototype, found, establish, launch, introduce, start, pioneer, initiate, publish, release, ship*, deploy, deliver, implement, configure, install, integrate, set up/set up/set up, customise, customize, author, illustrate, sketch, draw/drew/drawn, film, edit, animate, record, compile, formulate, devise, invent, architect, fabricate, manufacture, machine, weld, cook, bake, model^, render, print, bring/brought/brought, put/put/put, add, open, paint, photograph, shoot/shot/shot, stitch, sew, wireframe, storyboard, containerise, containerize, dockerise, dockerize, embed*, summarise, summarize, finalise, finalize, synthesise, synthesize, originate, blog*, propose, frame, sculpt, mould, solder, narrate, stage, tailor, index, plot*, showcase, co-author, co-create`,
  improve: `improve, cut/cut/cut, reduce, raise, increase, grow/grew/grown, simplify, streamline, optimise, optimize, refactor, redesign, rebuild/rebuilt/rebuilt, rewrite/rewrote/rewritten, upgrade, modernise, modernize, expand, extend, strengthen, double, halve, triple, save, lower, boost, enhance, refine, revise, update, restructure, reorganise, reorganize, fix, repair, resolve, solve, debug*, automate, eliminate, remove, replace, accelerate, shorten, lift, standardise, standardize, consolidate, migrate, convert, transform, speed up/sped up/sped up, tune, clean, renovate, revamp, retire, recover, restore, prevent, minimise, minimize, maximise, maximize, exceed, surpass, scale, secure, fine-tune, shift, move, turn, decrease, refresh, remodel^, stabilise, stabilize, reshape, reinforce, revitalise, rehabilitate, localise, localize, formalise, formalize, parallelise, trim*, change, widen, broaden, diversify, unify, adapt, adjust, amend, correct, rectify, tweak, patch, port, harden, encrypt, reformat*, rework, revive, tidy, unblock, tackle`,
  lead: `lead/led/led, manage, run/ran/run, direct, head, supervise, oversee/oversaw/overseen, coordinate, co-ordinate, organise, organize, plan*, schedule, assign, delegate, hire, recruit, chair, own, drive/drove/driven, steer, govern, control*, lead, host, conduct, facilitate, mobilise, mobilize, spearhead, captain, represent, budget, allocate, arrange, execute, administer, prioritise, prioritize, set/set/set, define, champion, co-found, co-lead/co-led/co-led, partner, collaborate, appoint, campaign, compete, induct, shortlist, mediate, orchestrate, regulate, carry out/carried out/carried out, roll out/rolled out/rolled out, hand over/handed over/handed over, outsource, pilot`,
  teach: `teach/taught/taught, train, coach, mentor, advise, counsel^, guide, onboard, educate, tutor, motivate, instruct, demonstrate, explain, present, speak/spoke/spoken, brief, consult, inspire, encourage, lecture, moderate, translate, interpret, inform, notify, remind, recommend, suggest, describe, clarify, welcome, escort, shadow, discuss, entertain`,
  sell: `sell/sold/sold, win/won/won, negotiate, close, pitch, promote, market, persuade, acquire, retain, generate, upsell/upsold/upsold, convince, attract, engage, advertise, brand, price, prospect, earn, fundraise, sponsor, position, target, achieve, attain, reach, hit/hit/hit, meet/met/met, outperform, call, canvass, contact, network, follow up/followed up/followed up, cross-sell/cross-sold/cross-sold, influence, resell/resold/resold, publicise, publicize, phone, correspond, interact`,
  study: `analyse, analyze, research, study, investigate, measure, test, check, inspect, audit, review, evaluate, assess, compare, survey, interview, map*, forecast/forecast/forecast, predict, track, monitor, diagnose, identify, find/found/found, discover, examine, verify, validate, calculate, estimate, benchmark, profile, observe, experiment, simulate, prove, show/showed/shown, detect, classify, cluster, segment, scrape, query, visualise, visualize, report, trace, explore, read/read/read, learn, screen, sample, search, annotate, crawl, parse, extract, determine, derive, compute, quantify, specify, gather, seek/sought/sought, cross-check, double-check, question, rate, judge, compile, tabulate, match, index`,
  handle: `handle, process, prepare, maintain, operate, collect, pay/paid/paid, order, file, sort, enter, reconcile, answer, respond, reply, greet, dispatch, pack, stock, serve, support, assist, care, treat, administer, dress, feed/fed/fed, lift, bill, invoice, post, ledger, balance, settle, disburse, submit*, register, issue, approve, authorise, authorize, document, log*, archive, digitise, digitize, transcribe, type, book, purchase, procure, source, buy/bought/bought, supply, distribute, store, count, label^, weigh, load, transport, drive/drove/driven, clear, close, escalate, troubleshoot/troubleshot/troubleshot, keep/kept/kept, hold/held/held, take/took/taken, give/gave/given, send/sent/sent, sterilise, sterilize, vaccinate, discharge, triage, chart, liaise, communicate, ensure, provide, perform, help, contribute, volunteer, work, use, apply, adopt, enforce, comply, protect, patrol*, guard, host, cater, commission, calibrate, service, overhaul, wire, survey, excavate, inspect, join, attend, participate, complete, finish, undertake/undertook/undertaken, do/did/done, oversee/oversaw/overseen, spend/spent/spent, gain, become/became/become, receive, qualify, rank, represent, choose/chose/chosen, select, nominate, elect, award, reward, recognise, recognize, involve, expose, familiarise, familiarize, acquaint, note, list, include, offer, share, connect, link, combine, merge, split/split/split, separate, visit, travel^, relocate, transfer*, refer*, invest, fund, trade, hedge, value, insure, underwrite/underwrote/underwritten, lend/lent/lent, credit, debit, tender, bid/bid/bid, quote, contract, draft, plead, argue, defend, litigate, notarise, sign, cultivate, harvest, irrigate, grind/ground/ground, drill, mount, polish, unload, wash, fill, equip*, navigate, accompany, alert, warn, avoid, sustain, obtain, nurture, satisfy, utilise, utilize, pass, act, follow, pick, catalogue, catalog, dedicate, deposit, coordinate, mark, restock, replenish, scan*, upload, download, align, lubricate, dismantle, donate, exchange, export, import, forward, mail, rent, lease, recycle, retrieve, return, rotate, route, seal, switch, tag*, tally, wrap*, fit*, lay/laid/laid, proofread/proofread/proofread, vet*, enrol*, fulfil*, decorate, admit*, immunise, immunize, inject, bathe, manage, look after/looked after/looked after`,
} as const;

export type VerbGroup = keyof typeof VERB_GROUPS;

/**
 * Tasks written as a noun, with the plain words for them: "Responsible for data entry in Tally" -> "Entered data in Tally".
 * Left: the task. Right: what someone did, with the verb first in its base form. The past tense is worked out for you.
 * A + joins two verbs: "gather+analyse requirements" gives "Gathered and analysed requirements".
 */
export const TASKS = `
data entry of = enter
data entry = enter data
data collection and analysis = collect+analyse data
data cleaning and analysis = clean+analyse data
data cleaning and visuali[sz]ation = clean+visualise data
data analysis and visuali[sz]ation = analyse+visualise data
data collection = collect data
data cleaning = clean data
data analysis = analyse data
data processing = process data
customer service = serve customers
customer support = support customers
customer handling = serve customers
client handling = advise clients
cash handling = handle cash
cash management = manage cash
cash collection = collect payments
payment collection = collect payments
stock (?:management|keeping|maintenance) = manage stock
stock (?:counting|taking|checking|verification) = count stock
inventory management = manage stock
inventory control = control stock
team (?:management|handling|leading) = lead a team
project management = manage projects
event (?:management|planning|coordination) = organise events
vendor management = manage vendors
account management = manage accounts
office management = run the office
store management = run the store
shift management = run the shift
floor management = run the floor
social media (?:management|marketing) = run the social media accounts
invoice processing = process invoices
order processing = process orders
claims? processing = process claims
payroll processing = process payroll
payroll management = process payroll
payroll = process payroll
report (?:preparation|generation|making|writing) = prepare reports
record (?:keeping|maintenance) = keep records
file maintenance = keep the files in order
bookkeeping = keep the books
book keeping = keep the books
gst (?:filing|return filing|returns? filing) = file GST returns
tax filing = file tax returns
tds filing = file TDS returns
bank reconciliation = reconcile bank statements
(?:website|web) (?:development|designing) = build websites
app development = build apps
mobile app development = build mobile apps
application development = build applications
software development = build software
front ?-?end development = build the front end
back ?-?end development = build the back end
full ?-?stack development = build web apps
database design = design the database
database management = manage the database
ui design = design the UI
ui development = build the UI
ui/ux design = design the UI
api development = build APIs
api integration = connect APIs
bug fix(?:es|ing) = fix bugs
pcb design = design PCBs
logo design = design logos
poster design = design posters
web design = design websites
debugging = fix bugs
unit testing = write unit tests
manual testing = test by hand
code reviews? = review code
test case (?:writing|preparation|design) = write test cases
requirements? gathering and analysis = gather+analyse requirements
requirements? analysis = analyse requirements
requirements? gathering = gather requirements
content writing = write articles
content creation = create content
blog writing = write blog posts
email marketing = run email campaigns
quality (?:control|checking|checks?|assurance|inspection) of = check the quality of
quality (?:control|checking|checks?|assurance|inspection) = check the quality of [what]
testing = test [what]
machine maintenance = maintain machines
machine operation = operate machines
patient care = care for patients
patient monitoring = monitor patients
vital signs? monitoring = monitor vital signs
medication administration = give medicines
lesson planning = plan lessons
class(?:room)? management = manage classes
exam(?:ination)? invigilation = supervise exams
recruitment = recruit staff
housekeeping = keep rooms clean
lead generation = find new leads
cold calling = call new customers
market research = research the market
order taking = take orders
appointment (?:booking|scheduling) = book appointments
travel arrangements? = arrange travel
troubleshooting of = fix
troubleshooting = fix
training sessions? = run training sessions
training programs = run training programs
training programmes = run training programmes
marketing campaigns = run marketing campaigns
testing activities = test each release
`;

/** Nouns made from verbs, so "Responsible for the maintenance of 40 servers" can become "Maintained 40 servers". */
export const VERB_NOUNS = `management=manage, development=develop, design=design, maintenance=maintain, implementation=implement, coordination=coordinate, co-ordination=coordinate, preparation=prepare, analysis=analyse, creation=create, integration=integrate, optimization=optimize, optimisation=optimise, installation=install, configuration=configure, supervision=supervise, execution=carry out, administration=administer, collection=collect, documentation=document, recruitment=recruit, resolution=resolve, reconciliation=reconcile, verification=verify, validation=validate, delivery=deliver, migration=migrate, automation=automate, selection=select, evaluation=evaluate, assessment=assess, promotion=promote, organisation=organise, organization=organize, production=produce, construction=build, distribution=distribute, inspection=inspect, investigation=investigate, calculation=calculate, translation=translate, planning=plan, training=train, testing=test, monitoring=monitor, handling=handle, processing=process, operation=operate, operations=run, deployment=deploy, upkeep=maintain, care=care, communication=communicate, collaboration=collaborate, liaison=liaise, opening=open, closing=close, generation=generate, submission=submit, registration=register, completion=complete, improvement=improve, reduction=reduce, arrangement=arrange, allocation=allocate, supply=supply, identification=identify, estimation=estimate, purchase=purchase, repair=repair, review=review, study=study, control=control, audit=audit, release=release, setup=set up, set-up=set up, assembly=assemble, conversion=convert, dispatch=dispatch, redesign=redesign, renovation=renovate, digitisation=digitise, digitization=digitize, upgrade=upgrade, facilitation=facilitate`;
