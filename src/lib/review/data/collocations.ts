/**
 * Which verbs go with which things.
 *
 * "Worked on the login page" can mean that someone built, designed, tested or fixed it, and each of these sounds right
 * in front of "the login page". Nobody answers a database, builds a customer or packs sales. So a verb is only offered
 * when the thing is in this list. For everything else the editor asks a question.
 *
 * To add one: the things on the left, up to four verbs in the past tense on the right. Read every pair aloud first.
 */
export const GOES_WITH = `
website, websites, web page, web pages, web app, web apps, app, apps, application, applications, portal, portals, game, games, plugin, plugins, software, chatbot, chatbots, extension, extensions = Built, Designed, Tested, Fixed
page, pages, module, modules, feature, features, screen, screens, form, forms, component, components, front end, back end, frontend, backend, front-end, back-end, api, apis, interface, interfaces, ui = Built, Designed, Tested, Fixed
system, systems, platform, platforms, pipeline, pipelines, prototype, prototypes, robot, robots = Built, Designed, Tested, Improved
model, models = Built, Tested, Improved
machine learning model, machine learning models, ml model, ml models, deep learning model, deep learning models, neural network, neural networks, prediction model, prediction models, classification model, classification models = Built, Trained, Tested, Improved
algorithm, algorithms, script, scripts, sql queries, sql query, database queries = Wrote, Tested, Improved
bug, bugs, defect, defects, error, errors, issue, issues = Fixed, Found, Reported, Documented
ticket, tickets, request, requests = Answered, Resolved, Sorted, Closed
report, reports, presentation, presentations = Prepared, Wrote, Checked, Presented
dashboard, dashboards, spreadsheet, spreadsheets, chart, charts = Built, Updated, Checked, Presented
database, databases, schema, schemas = Designed, Built, Updated, Cleaned
data, dataset, datasets, data set, data sets = Collected, Cleaned, Checked, Analysed
code = Wrote, Reviewed, Tested, Fixed
test cases, test case, unit tests, automated tests, api tests, integration tests = Wrote, Ran, Automated, Updated
customer queries, client queries, student queries, parent queries, complaint, complaints, enquiries, inquiries, customer issues = Answered, Recorded, Resolved, Followed up on
call, calls = Answered, Made, Recorded
email, emails, e-mails = Answered, Wrote, Sorted
customer, customers, client, clients, guest, guests, visitor, visitors, shoppers = Served, Advised, Called, Welcomed
patient, patients = Cared for, Monitored, Assessed
invoice, invoices, bill, bills, voucher, vouchers, quotation, quotations, receipt, receipts, purchase order, purchase orders = Prepared, Checked, Filed, Sent
gst returns, tax returns, tds returns, gst return, tax return = Prepared, Checked, Filed
ledger, ledgers, customer accounts, client accounts, vendor accounts, supplier accounts, bank accounts = Kept, Checked, Reconciled
social media accounts, social media account, social media handles = Ran, Planned, Designed posts for
payment, payments = Made, Checked, Recorded, Collected
petty cash, cash = Managed, Counted, Recorded
budget, budgets = Planned, Managed, Tracked
campaign, campaigns = Planned, Designed, Ran, Measured
post, posts, article, articles, blog, blogs, content, newsletter, newsletters = Wrote, Edited, Planned, Published
poster, posters, logo, logos, banner, banners, flyer, flyers, brochure, brochures, illustration, illustrations = Designed, Drew, Edited
video, videos, reel, reels, film, films = Filmed, Edited, Published
photo, photos, photographs = Took, Edited, Published
event, events, fest, fests, workshop, workshops, seminar, seminars, conference, conferences, webinar, webinars, camp, camps, exhibition, exhibitions = Organised, Planned, Hosted, Promoted
meeting, meetings = Led, Planned, Took notes in
interview, interviews = Scheduled, Held
class, classes, lesson, lessons = Taught, Planned
student, students, pupils = Taught, Guided, Assessed
machine, machines, equipment, engine, engines, motor, motors = Operated, Repaired, Assembled, Tested
vehicle, vehicles, car, cars, bikes, trucks = Drove, Repaired, Serviced
circuit, circuits, pcb, pcbs, pcb boards, device, devices, sensor, sensors = Designed, Assembled, Tested, Repaired
drawing, drawings, layout, layouts = Prepared, Checked, Corrected
product, products = Sold, Packed, Tested, Presented
order, orders = Took, Packed, Checked, Delivered
stock, inventory = Counted, Ordered, Checked
record, records, file, files, document, documents, documentation, manual, manuals = Prepared, Checked, Updated
network, networks, server, servers = Set up, Monitored, Repaired
shipment, shipments, delivery, deliveries, parcels = Packed, Tracked, Checked
sample, samples = Collected, Tested, Labelled
`;

/** Only for someone who says that these were their responsibility. */
export const LEADS = `
team, teams, staff, crew, workers, interns, volunteers, executives, employees = Led, Managed, Trained
store, shop, front desk, reception, counter, canteen, office, branch, warehouse, kitchen, department, section = Ran, Managed
`;

/** These end like a thing from the list but mean something else. */
export const LOOKS_ALIKE = /\b(?:operating systems?|big data|yellow pages|training (?:programs?|modules?)|soft ?skills|training sessions?|head office|post office|solar system|metric system|open issues|social issues)$/i;

/**
 * Things that need "a" or "the" when nothing else stands in front of them.
 * Many résumés leave it out: "Organised college fest".
 */
export const ARTICLES = {
  a: "app, application, website, site, system, platform, dashboard, report, model, tool, portal, game, chatbot, robot, team, project, camp, event, workshop, seminar, campaign, network, server, script, plugin, prototype, tournament, competition, hackathon, course, library, plan, machine, booklet, group, circuit, device, survey, newsletter, video, poster, logo, booth, exhibition, session, line, feature, page of, group of, stall, talk, lab, kit, form, shop floor",
  the: "front end, back end, frontend, backend, front-end, back-end, fest, festival, store, shop, office, department, warehouse, front desk, reception, canteen, kitchen, budget, payroll, module, page, screen, database, ui, interface, branch, audit, audit file, annual day, sports day, sports meet, counter, night shift, day shift, morning shift, stock register, attendance register, cash book, cash counter, help desk, mess, press, lathe, boiler, generator, furnace, conveyor, register, catalogue, roster, timetable, calendar, checkout flow, lab, library, garden, hall, stage, sound system, cash register, reception desk, workshop floor, assembly line, production line",
};

/** What people do with a tool: "Worked with Figma" becomes "Designed [what] in Figma". The groups are the ones in resume/skills.ts. */
export const TOOL_VERBS: Record<string, [verb: string, link: string]> = {
  "Programming languages": ["Built", "with"],
  "Web frontend": ["Built", "with"],
  "Backend and APIs": ["Built", "with"],
  Mobile: ["Built", "with"],
  Databases: ["Built", "with"],
  "Data and AI": ["Built", "with"],
  "Cloud and DevOps": ["Ran", "on"],
  Design: ["Designed", "in"],
  Engineering: ["Designed", "with"],
  "Business and finance": ["Prepared", "in"],
};
/** Single tools that do not follow their group. */
export const TOOL_EXCEPTIONS: Record<string, [verb: string, link: string]> = {
  Excel: ["Prepared", "in"],
  "Power BI": ["Prepared", "in"],
  Tableau: ["Prepared", "in"],
  Looker: ["Prepared", "in"],
  Statistics: ["Analysed", "with"],
  pandas: ["Analysed", "with"],
  NumPy: ["Analysed", "with"],
  Figma: ["Designed", "in"],
  Arduino: ["Built", "with"],
  "Raspberry Pi": ["Built", "with"],
  IoT: ["Built", "with"],
  Git: ["Built", "with"],
  Linux: ["Ran", "on"],
};

/** Programs you work inside, so the work was done "in" them. For everything else we write "with". */
export const INSIDE = /^(?:(?:ms |microsoft |google |advanced )?(?:excel|word|powerpoint|access|sheets|docs|slides)|tally(?:\.?\s?erp)?(?: ?9| prime)?|sap(?: \w+)?|power ?bi|tableau|looker(?: studio)?|figma|photoshop|adobe \w+|illustrator|indesign|canva|coreldraw|autocad|solidworks|catia|creo|ansys|matlab|quickbooks|zoho(?: \w+)?|jira|react(?:\.?js)?|angular|vue(?:\.?js)?|next\.?js|node(?:\.?js)?|express(?:\.?js)?|python|java|javascript|typescript|c|c\+\+|c#|php|laravel|django|flask|spring boot|kotlin|swift|flutter|react native|go|ruby|rails|html(?: and css|, css and javascript)?)$/i;

/** "Used React for front end": what the tool was used for, and how to say that something was made. */
export const USES: { what: RegExp; made: string }[] = [
  { what: /^(?:the )?front ?-?end(?: development| part)?$/i, made: "Build the front end" },
  { what: /^(?:the )?(?:back ?-?end|server(?: side)?)(?: development| part)?$/i, made: "Build the back end" },
  { what: /^(?:the )?(?:database|data ?base management|storage|storing data|data storage)$/i, made: "Build the database" },
  { what: /^(?:the )?(?:login|log-?in|sign-?in|authentication|user authentication|login page|auth)$/i, made: "Build the login" },
  { what: /^(?:the )?(?:ui|user interface|ui\/ux|ui design|screens|screen design|wireframes|wireframing)$/i, made: "Design the UI" },
  { what: /^(?:the )?api(?:s| development)?$/i, made: "Build the API" },
  { what: /^(?:making |creating |preparing )?(?:the )?(?:reports?|reporting|mis reports?)$/i, made: "Prepare reports" },
  { what: /^(?:making |creating |building )?(?:the )?dashboards?$/i, made: "Build dashboards" },
  { what: /^(?:making |creating |designing )?(?:the )?posters?$/i, made: "Design posters" },
  { what: /^(?:the )?(?:accounting|accounts|book-?keeping|accounting entries)$/i, made: "Keep the accounts" },
  { what: /^(?:the )?(?:billing|invoicing|invoices)$/i, made: "Prepare invoices" },
  { what: /^(?:the )?(?:deployment|hosting|deploying)$/i, made: "Host the [app]" },
  { what: /^(?:the )?(?:data analysis|analysis|analysing data|analyzing data)$/i, made: "Analyse data" },
  { what: /^(?:the )?(?:automation testing|automated testing|automation|test automation)$/i, made: "Automate the tests" },
  { what: /^(?:the )?testing$/i, made: "Test [what]" },
];
