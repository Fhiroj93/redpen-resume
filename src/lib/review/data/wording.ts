/**
 * Words an editor cuts or changes. One line each: words | what to do | short margin note | why.
 *
 * what to do: "cut" strikes the words, "use X" replaces them, "show" asks for proof instead of the claim.
 * Words are matched whole and in any capitals. "/" separates spellings of the same thing.
 */
export const FILLERS = `
successfully | cut | Cut | If it had failed, it would not be on your page.
effectively and efficiently/efficiently and effectively/successfully and efficiently/efficiently and successfully/effectively/efficiently | cut | Cut | These words sound good and say nothing. The result should show it.
in this project i have/in this project, i have/in this project i/in this project we have/in this project we | cut | Cut | The heading already says which project it is. Start with the verb.
on a daily basis | use daily | Shorter | One word does the work of four.
on a weekly basis | use weekly | Shorter | One word does the work of four.
on a monthly basis | use monthly | Shorter | One word does the work of four.
on a regular basis | use regularly | Shorter | One word does the work of four. A number is better still.
in order to | use to | Shorter | "To" means the same.
so as to | use to | Shorter | "To" means the same.
with the help of | use with | Shorter | "With" means the same.
by making use of/making use of | use using | Shorter | One word is enough.
due to the fact that | use because | Shorter | One word is enough.
for the purpose of | use for | Shorter | One word is enough.
in the field of | use in | Shorter | "In" means the same.
utilized/utilised | use used | Plain word | "Used" is shorter and nobody has to slow down.
utilizing/utilising | use using | Plain word | "Using" is shorter and nobody has to slow down.
leveraged | use used | Plain word | "Used" is shorter and nobody has to slow down.
leveraging | use using | Plain word | "Using" is shorter and nobody has to slow down.
various/several different/different types of/a variety of/a number of/numerous | show | Which ones? | "Various" hides the facts. Name them, or count them.
etc/etc. | show | Which ones? | "Etc." tells the reader you stopped halfway. Name the two that matter most.
and so on/and many more | show | Which ones? | Name the ones that matter and stop there.
duties as assigned/other duties as assigned/any other work assigned | cut | Cut | Everyone does some of this. It takes the place of something only you did.
`;

export const CLICHES = `
hard working/hardworking/hard-working/hard worker/hard work | show | Show it | Everyone writes this, so nobody believes it. One line about something difficult you finished says it better.
team player/good team player/team work/teamwork | show | Which team? | Name a team and what you did for it. That proves it.
quick learner/fast learner/quick grasping ability/ability to learn quickly/willing to learn/willingness to learn/eager to learn | show | Learned what? | Say what you learned, how fast, and what you built with it.
self motivated/self-motivated/highly motivated/self starter/self-starter/motivated individual | show | Show it | A project nobody asked you to do proves this in one line.
results driven/results-driven/result oriented/result-oriented/results oriented/results-oriented/goal oriented/goal-oriented | show | Which result? | Give the result. Then the claim is not needed.
detail oriented/detail-oriented/attention to detail/eye for detail | show | Show it | A clean page shows this. So does a mistake you caught before it cost money.
excellent communication skills/good communication skills/strong communication skills/effective communication skills/communication skills/good communicator/excellent communicator | show | Where? | Say where you used it: a talk to 80 people, a weekly client call, a guide you wrote.
proven track record/proven ability/track record of success | show | Prove it | A track record is a list of results. Show two of them.
think outside the box/thinking outside the box/out of the box thinking/out-of-the-box thinking | show | For example? | This phrase is inside the box by now. Give the idea you had.
go getter/go-getter/go the extra mile/going the extra mile/give 100%/giving my 100% | cut | Cut | It is a slogan. Use the space for a fact.
dynamic/enthusiastic/energetic/dedicated/sincere/passionate/passion for | show | Says who? | You cannot be the judge of this. Let the work show it.
positive attitude/good attitude/optimistic/positive thinker | show | Show it | It is pleasant, and it is in every second résumé. It does not help anyone choose you.
punctual/honest/honesty/punctuality/responsible person | cut | Cut | People expect this of everyone. Listing it makes them wonder why.
problem solving skills/problem solver/good problem solver/strong problem solving | show | Which problem? | Describe one problem and how you solved it.
leadership qualities/leadership skills/good leadership | show | Led whom? | Say how many people, and what you got done together.
works well under pressure/work well under pressure/working well under pressure/ability to work under pressure/work under pressure | show | When? | Name the deadline or the busy shift. That is the proof.
ability to work independently/work independently/able to work independently/work both independently and in a team/independently as well as in a team | show | For example? | Something you did alone shows it.
multitasker/multi-tasker/multi tasking/multitasking/handling multiple tasks/ability to multitask | show | How many? | Give the number: how many clients, projects or deadlines at the same time.
smart worker/smart work/quick witted | cut | Cut | It asks the reader to take your word for it.
strategic thinker/visionary/guru/ninja/rockstar/rock star/wizard/synergy/synergies/best of breed/best-in-class/world class/world-class | cut | Cut | These words were tired ten years ago. A fact is stronger.
growth of the company as well as myself/growth of the organization/growth of the organisation/mutual growth | cut | Cut | It is on thousands of pages. Say what you can do in your first month instead.
`;

/** Words in a skills list that say little today, with the reason. "all" means for everyone, otherwise only for these fields. */
export const WEAK_SKILLS = `
internet/internet browsing/web browsing/internet surfing/surfing/browsing | all | Everyone uses the internet. The space is worth more.
email/e-mail/emailing/ms outlook/outlook | all | Everyone can write an email.
typing/basic typing | all | Only useful for typing jobs, and then with your speed in words per minute.
basic computer knowledge/basic computers/basic computer skills/computer basics/basics of computer/basic knowledge of computers/computer knowledge/basic computer | all | Name two programs you really use instead.
windows/ms windows/windows xp/windows 7/windows 8/windows 10/windows 11/operating system windows | all | People assume it. Windows Server is different: write that in full if you ran it.
ms word/microsoft word/word/ms office/microsoft office/ms powerpoint/ms paint/paint/notepad | software,data | For technical work people assume it. It pushes your real tools down the list.
flash/adobe flash/macromedia flash/dreamweaver/frontpage/ms frontpage/internet explorer/visual basic 6/vb 6/vb6/foxpro/turbo c/turbo c++ | all | This has not been used for years. It makes the page look old.
google/google search/googling/whatsapp/facebook browsing | all | Everyone does this.
`;
