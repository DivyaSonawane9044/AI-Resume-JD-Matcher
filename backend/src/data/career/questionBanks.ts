/**
 * Curated, original multiple-choice question banks for the Quests feature.
 * Every question has exactly four options, one correct answer and a short explanation.
 * Options are shuffled when a quiz is started, so answer positions here don't matter.
 * Tests in __tests__/career/quests.unit.test.ts check every entry is well formed.
 */

export const QUEST_TRACKS = ["aptitude", "communication", "management", "engineering", "custom"] as const;
export type QuestTrack = (typeof QUEST_TRACKS)[number];
/** Tracks that have a curated bank ("custom" is AI-only, with the banks as fallback). */
export const BANK_TRACKS = ["aptitude", "communication", "management", "engineering"] as const;
export type BankTrack = (typeof BANK_TRACKS)[number];

export const QUESTION_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export type BankQuestion = {
  id: string;
  topic: string;
  difficulty: QuestionDifficulty;
  text: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
};

type Opts = [string, string, string, string];
const q = (
  id: string,
  topic: string,
  difficulty: QuestionDifficulty,
  text: string,
  options: Opts,
  answerIndex: 0 | 1 | 2 | 3,
  explanation: string,
): BankQuestion => ({ id, topic, difficulty, text, options, answerIndex, explanation });

/* ─── Aptitude ─────────────────────────────────────────────────────────────── */

const QUANT = "Quantitative";
const LOGIC = "Logical reasoning";
const DI = "Data interpretation";

const aptitude: BankQuestion[] = [
  q("apt-01", QUANT, "easy", "A shirt priced at ₹800 is sold at a 15% discount. What is the sale price?", ["₹680", "₹685", "₹700", "₹720"], 0, "15% of 800 is 120, so the sale price is 800 − 120 = ₹680."),
  q("apt-02", QUANT, "easy", "A train covers 180 km in 2.5 hours. What is its average speed?", ["70 km/h", "72 km/h", "75 km/h", "80 km/h"], 1, "Speed = distance ÷ time = 180 ÷ 2.5 = 72 km/h."),
  q("apt-03", QUANT, "medium", "₹640 is shared between A and B in the ratio 3 : 5. How much does B get?", ["₹240", "₹384", "₹400", "₹420"], 2, "There are 3 + 5 = 8 parts, so one part is 640 ÷ 8 = 80. B gets 5 × 80 = ₹400."),
  q("apt-04", QUANT, "medium", "What is the simple interest on ₹5,000 at 8% per year for 3 years?", ["₹1,000", "₹1,200", "₹1,260", "₹1,400"], 1, "Simple interest = P × R × T ÷ 100 = 5,000 × 8 × 3 ÷ 100 = ₹1,200."),
  q("apt-05", QUANT, "medium", "A can finish a job in 12 days and B in 6 days. Working together, how long do they take?", ["3 days", "4 days", "6 days", "9 days"], 1, "Together they do 1/12 + 1/6 = 3/12 = 1/4 of the job per day, so 4 days."),
  q("apt-06", QUANT, "hard", "A price rises by 20% and then falls by 20%. What is the overall change?", ["No change", "4% decrease", "4% increase", "2% decrease"], 1, "100 → 120 → 120 × 0.8 = 96, a 4% decrease. The fall is taken on a larger base than the rise."),
  q("apt-07", QUANT, "medium", "The average of five numbers is 18. After removing one number, the average of the other four is 16. Which number was removed?", ["22", "24", "26", "28"], 2, "Total of five = 90, total of four = 64, so the removed number is 90 − 64 = 26."),
  q("apt-08", QUANT, "hard", "₹10,000 is invested at 10% per year, compounded annually. What is the amount after 2 years?", ["₹12,000", "₹12,100", "₹12,210", "₹11,000"], 1, "10,000 × 1.1 × 1.1 = ₹12,100. Year two earns interest on the first year's interest too."),
  q("apt-09", QUANT, "easy", "What is 35% of 240?", ["72", "84", "96", "88"], 1, "10% of 240 is 24, so 35% is 3.5 × 24 = 84."),
  q("apt-10", QUANT, "hard", "Two pipes fill a tank in 20 and 30 minutes. A drain empties it in 60 minutes. With all three open, how long does the tank take to fill?", ["12 minutes", "15 minutes", "18 minutes", "20 minutes"], 1, "Per minute: 1/20 + 1/30 − 1/60 = 3/60 + 2/60 − 1/60 = 4/60 = 1/15, so 15 minutes."),
  q("apt-11", QUANT, "medium", "An item bought for ₹400 is sold for ₹460. What is the profit percentage?", ["12%", "13%", "15%", "60%"], 2, "Profit is ₹60 on a cost of ₹400: 60 ÷ 400 = 15%. Profit % is always on cost price."),
  q("apt-12", QUANT, "medium", "A number increased by 25% becomes 150. What is the number?", ["112.5", "120", "125", "130"], 1, "1.25 × n = 150, so n = 150 ÷ 1.25 = 120."),
  q("apt-13", LOGIC, "easy", "What comes next: 2, 6, 12, 20, 30, ?", ["40", "42", "44", "36"], 1, "The gaps are 4, 6, 8, 10, so the next gap is 12: 30 + 12 = 42."),
  q("apt-14", LOGIC, "medium", "All managers are employees. Some employees work remotely. Which statement must be true?", ["Some managers work remotely", "All employees are managers", "Some remote workers are employees", "No manager works remotely"], 2, "\"Some employees work remotely\" means at least one remote worker is an employee. Nothing links managers to remote work either way."),
  q("apt-15", LOGIC, "medium", "If CAT is written as DBU, how is DOG written?", ["EPH", "ENH", "CPF", "EPG"], 0, "Each letter moves one place forward: D→E, O→P, G→H."),
  q("apt-16", LOGIC, "easy", "Which number does not belong: 25, 49, 63, 81?", ["25", "49", "63", "81"], 2, "25, 49 and 81 are perfect squares (5², 7², 9²). 63 is not."),
  q("apt-17", LOGIC, "medium", "Riya is taller than Sam. Sam is taller than Tom. Uma is shorter than Tom. Who is the shortest?", ["Riya", "Sam", "Tom", "Uma"], 3, "The order from tallest is Riya > Sam > Tom > Uma, so Uma is the shortest."),
  q("apt-18", LOGIC, "hard", "You face north, turn 90° right, then turn 180°, then turn 90° left. Which way do you face now?", ["North", "East", "South", "West"], 2, "North → right → East → 180° → West → left → South."),
  q("apt-19", LOGIC, "medium", "A is B's sister. C is B's mother. D is C's father. How is A related to D?", ["Daughter", "Granddaughter", "Niece", "Sister"], 1, "A is C's daughter, and C is D's child, so A is D's granddaughter."),
  q("apt-20", LOGIC, "hard", "What comes next: 3, 7, 15, 31, 63, ?", ["95", "125", "127", "126"], 2, "Each term is double the previous plus one: 63 × 2 + 1 = 127."),
  q("apt-21", LOGIC, "medium", "In a row of 30 students, Asha is 12th from the left. What is her position from the right?", ["18th", "19th", "20th", "17th"], 1, "Position from right = total − position from left + 1 = 30 − 12 + 1 = 19."),
  q("apt-22", LOGIC, "hard", "\"If it rains, the match is cancelled.\" The match was not cancelled. What follows?", ["It rained", "It did not rain", "The match was postponed", "Nothing can be concluded"], 1, "If rain always cancels the match, a match that went ahead means it did not rain (modus tollens)."),
  q("apt-23", DI, "easy", "Quarterly sales were Q1: 120, Q2: 150, Q3: 90, Q4: 140 units. What were total sales for the year?", ["480", "500", "510", "520"], 1, "120 + 150 + 90 + 140 = 500 units."),
  q("apt-24", DI, "medium", "Quarterly sales were Q1: 120, Q2: 150, Q3: 90, Q4: 140 units. What was the percentage change from Q2 to Q3?", ["−40%", "−60%", "−35%", "−30%"], 0, "(90 − 150) ÷ 150 = −60 ÷ 150 = −40%."),
  q("apt-25", DI, "medium", "A ₹8,00,000 budget is split: rent 30%, salaries 45%, marketing 15%, other 10%. How much goes to marketing?", ["₹80,000", "₹1,00,000", "₹1,20,000", "₹1,50,000"], 2, "15% of 8,00,000 = ₹1,20,000."),
  q("apt-26", DI, "hard", "Revenue was ₹50 lakh in 2023, ₹60 lakh in 2024 and ₹75 lakh in 2025. Which year had the higher growth rate, and what was it?", ["2024, 20%", "2025, 25%", "2025, 15%", "2024, 25%"], 1, "2024: 10 ÷ 50 = 20%. 2025: 15 ÷ 60 = 25%. Growth is measured against the previous year."),
  q("apt-27", DI, "medium", "In a team of 40, 18 people use Python, 15 use Java and 7 use both. How many use neither?", ["7", "12", "14", "16"], 2, "People using at least one = 18 + 15 − 7 = 26, so 40 − 26 = 14 use neither."),
  q("apt-28", DI, "medium", "Monthly website visitors were Jan: 1,200, Feb: 1,500, Mar: 1,800, Apr: 2,100. What was the monthly average?", ["1,600", "1,650", "1,700", "1,500"], 1, "Total = 6,600 over 4 months, so the average is 1,650."),
];

/* ─── Communication ────────────────────────────────────────────────────────── */

const GRAMMAR = "Grammar";
const EMAIL = "Email etiquette";
const READING = "Reading comprehension";

const PASSAGE_DECISIONS =
  "Passage: \"Remote teams that write decisions down move faster. When a choice is recorded with its reason, new members can catch up without meetings, and old debates are not reopened every quarter. The cost is a few minutes of writing; the saving is hours of repeated discussion.\"";
const PASSAGE_PILOT =
  "Passage: \"The pilot programme cut onboarding time from ten days to six. However, it ran only in the Pune office, where most new hires already had industry experience. Before a national rollout, the company plans a second pilot in two other cities.\"";

const communication: BankQuestion[] = [
  q("com-01", GRAMMAR, "medium", "Choose the correct verb: \"Neither the manager nor the interns ___ attending the review.\"", ["is", "are", "be", "was"], 1, "With neither…nor, the verb agrees with the nearer subject. \"Interns\" is plural, so \"are\"."),
  q("com-02", GRAMMAR, "easy", "Choose the correct word: \"The team shared ___ results on Friday.\"", ["it's", "its", "its'", "it is"], 1, "\"Its\" is the possessive. \"It's\" always means \"it is\" or \"it has\"."),
  q("com-03", GRAMMAR, "medium", "Which sentence is correct?", ["Each of the reports have a summary.", "Each of the reports has a summary.", "Each of the report have a summary.", "Each of the reports having a summary."], 1, "\"Each\" is singular, so it takes \"has\", even though \"reports\" is plural."),
  q("com-04", GRAMMAR, "easy", "Choose the correct word: \"We received ___ complaints this month than last month.\"", ["less", "fewer", "lesser", "little"], 1, "Use \"fewer\" for things you can count (complaints) and \"less\" for amounts (less time)."),
  q("com-05", GRAMMAR, "medium", "Choose the correct word: \"The new policy will ___ every department.\"", ["effect", "affect", "affects", "effects"], 1, "\"Affect\" is usually the verb (to influence); \"effect\" is usually the noun (the result)."),
  q("com-06", GRAMMAR, "hard", "Which sentence avoids a dangling modifier?", ["After reviewing the data, an error was found.", "After reviewing the data, the team found an error.", "After reviewing the data, the error was obvious.", "Reviewing the data, an error appeared."], 1, "The opening phrase must describe the subject that follows. Only \"the team\" can review data."),
  q("com-07", GRAMMAR, "easy", "Choose the correct word: \"Please send the file to Priya and ___.\"", ["I", "me", "myself", "mine"], 1, "Remove \"Priya and\" to test it: \"send the file to me\". \"Myself\" is only for reflexive use."),
  q("com-08", GRAMMAR, "hard", "Which sentence is punctuated correctly?", ["We have three priorities; speed, quality, and cost.", "We have three priorities: speed, quality, and cost.", "We have: three priorities speed, quality, and cost.", "We have three priorities, speed; quality; and cost."], 1, "A colon introduces a list after a complete clause. Semicolons join clauses, not list items like these."),
  q("com-09", GRAMMAR, "easy", "Which spelling is correct?", ["acommodate", "accomodate", "accommodate", "acomodate"], 2, "\"Accommodate\" has a double c and a double m."),
  q("com-10", GRAMMAR, "medium", "Complete with parallel structure: \"The role involves writing reports, analysing data and ___ with clients.\"", ["to meet", "meeting", "meet", "met"], 1, "Items in a list should share a form: writing, analysing, meeting."),
  q("com-11", GRAMMAR, "medium", "Choose the correct word: \"To ___ should I address the letter?\"", ["who", "whom", "whose", "who's"], 1, "After a preposition (\"to\"), use the object form \"whom\"."),
  q("com-12", EMAIL, "easy", "Which subject line works best when asking your manager to approve leave?", ["Hi", "Leave request: 12–14 March", "URGENT!!!", "Question"], 1, "A good subject line says what the email is about and anything time-bound, so it can be found and acted on."),
  q("com-13", EMAIL, "easy", "When is BCC the right choice?", ["To make a colleague feel included", "To hide recipients' addresses from each other in a group email to external contacts", "To secretly let your manager watch a conversation", "Whenever an email has more than three recipients"], 1, "BCC protects people's addresses in mass emails. Using it to secretly copy someone tends to damage trust if discovered."),
  q("com-14", EMAIL, "medium", "You receive an email with confidential salary data that was meant for a colleague. What should you do?", ["Forward it to the right colleague", "Tell the sender it reached you by mistake and delete it as your policy requires", "Ignore it", "Reply-all to warn everyone"], 1, "Tell the sender so they can contain the leak, and don't spread the data further, even to the intended person."),
  q("com-15", EMAIL, "medium", "When is \"Reply all\" appropriate?", ["Always, so nobody misses anything", "When everyone on the thread needs your reply", "Only when you are the most senior person", "Never in a work setting"], 1, "Reply-all only when the whole group needs your message; otherwise reply to the sender."),
  q("com-16", EMAIL, "easy", "Which greeting suits a first email to a recruiter named Ms Rao whom you haven't met?", ["Hey buddy,", "Dear Ms Rao,", "Hiii!", "(no greeting)"], 1, "A first contact should be polite and use the person's name. \"Dear\" or \"Hello\" with their name is safe."),
  q("com-17", EMAIL, "hard", "You will miss a deadline you committed to. Which email is most effective?", ["A long explanation of everything that went wrong", "Saying nothing until someone asks", "A short note that owns the delay, gives a realistic new date and says what you're doing to meet it", "Blaming another team so it isn't held against you"], 2, "Owning the slip early, with a new date and a plan, lets others adjust and keeps your credibility."),
  q("com-18", EMAIL, "medium", "A week has passed with no reply to your request. What is the best follow-up?", ["Resend the same email with \"???\" in the subject", "A short, polite nudge that refers to your earlier email and restates the request", "Escalate straight to their manager", "Wait indefinitely"], 1, "A brief, friendly reminder that makes it easy to act is usually enough. Escalate only if it is genuinely blocking."),
  q("com-19", EMAIL, "easy", "Where should the main request go in an email to a busy stakeholder?", ["In the first two lines", "In the last paragraph", "In the subject line only", "In an attachment"], 0, "Busy readers scan the top. Put the ask and any deadline up front, then the context."),
  q("com-20", EMAIL, "hard", "Which reply declines a meeting most professionally?", ["Can't. Busy.", "Thanks for the invite. I can't make Thursday; could we try Friday at 3 pm, or I can send my notes beforehand?", "Why do we even need this meeting?", "No reply, just decline the calendar invite"], 1, "It thanks the person, gives a clear answer and offers an alternative, so the work still moves forward."),
  q("com-21", EMAIL, "medium", "What is good practice when sending an attachment?", ["Mention it in the body and give the file a clear name", "Send it with no message so it stands out", "Attach every related file just in case", "Paste the file contents into the subject line"], 0, "Saying what is attached and why, with a descriptive file name, helps the reader and avoids the \"forgot the attachment\" reply."),
  q("com-22", READING, "medium", `${PASSAGE_DECISIONS} What is the main idea?`, ["Remote work is slower than office work", "Writing decisions down saves time overall", "Meetings should be banned", "New members need more training"], 1, "The passage argues that a small writing cost prevents larger costs of repeated discussion."),
  q("com-23", READING, "easy", `${PASSAGE_DECISIONS} What does the author present as the cost?`, ["Hours of discussion", "A few minutes of writing", "Hiring new members", "Quarterly reviews"], 1, "\"The cost is a few minutes of writing\" is stated directly."),
  q("com-24", READING, "medium", `${PASSAGE_PILOT} Why is the company running a second pilot?`, ["The first pilot failed", "The first results may not hold for offices with less experienced hires", "Pune is closing", "To slow down onboarding"], 1, "The first pilot's hires were already experienced, so the improvement may not generalise."),
  q("com-25", READING, "medium", `${PASSAGE_PILOT} By what percentage did onboarding time fall in the pilot?`, ["4%", "40%", "60%", "67%"], 1, "From ten days to six is a drop of four days: 4 ÷ 10 = 40%."),
  q("com-26", READING, "hard", "\"Sales rose 12% after our price cut, but sales also rose at competitors who did not cut prices.\" Which conclusion is best supported?", ["The price cut caused the whole rise", "The price cut may not be the main reason for the rise", "Competitors copied the price cut", "Sales will keep rising"], 1, "A similar rise without a price cut suggests something else (e.g. seasonal demand) may explain much of it."),
  q("com-27", READING, "easy", "\"Her feedback was candid: she named every weakness but also explained how to fix it.\" What does \"candid\" mean here?", ["Rude", "Frank and honest", "Vague", "Secret"], 1, "Candid means open and honest. The sentence shows it was direct but constructive."),
];

/* ─── Management ───────────────────────────────────────────────────────────── */

const PRIORITY = "Prioritisation";
const STAKE = "Stakeholder management";
const FINPROD = "Finance & product sense";

const management: BankQuestion[] = [
  q("mgt-01", PRIORITY, "easy", "In the Eisenhower matrix, what should you do with a task that is important but not urgent?", ["Do it immediately", "Schedule it", "Delegate it", "Drop it"], 1, "Important, non-urgent work (planning, learning) should be scheduled so it doesn't get crowded out."),
  q("mgt-02", PRIORITY, "medium", "You have three tasks due today and your manager adds an urgent fourth. What is the best first step?", ["Work late and do all four", "Ask your manager which existing task can move", "Start the new one and hope the others fit", "Quietly drop the hardest task"], 1, "Making the trade-off visible lets your manager choose, instead of you guessing and missing something important."),
  q("mgt-03", PRIORITY, "medium", "In a RICE score (Reach, Impact, Confidence, Effort), which factor divides the others?", ["Reach", "Impact", "Confidence", "Effort"], 3, "RICE = (Reach × Impact × Confidence) ÷ Effort, so more effort lowers the score."),
  q("mgt-04", PRIORITY, "easy", "In MoSCoW prioritisation, what does the W stand for?", ["Want to have", "Won't have (this time)", "Worth having", "Wait"], 1, "Must, Should, Could, Won't have this time. Agreeing what is out of scope is as useful as what is in."),
  q("mgt-05", PRIORITY, "hard", "Which feature gives the best value per unit of effort? A: value 8, effort 2. B: value 9, effort 6. C: value 5, effort 1. D: value 3, effort 3.", ["A", "B", "C", "D"], 2, "Value ÷ effort: A = 4, B = 1.5, C = 5, D = 1. C is the best quick win."),
  q("mgt-06", PRIORITY, "medium", "What does the Pareto principle suggest?", ["Every task deserves equal effort", "Roughly 80% of results often come from 20% of causes", "Work expands to fill the time available", "Always do the hardest task first"], 1, "It's a rule of thumb: find the few causes that drive most of the outcome and focus there."),
  q("mgt-07", PRIORITY, "hard", "A task on the critical path, with no slack, slips by two days. What happens?", ["Nothing, other tasks absorb it", "The project end date slips by two days unless time is recovered", "Only that task's owner is affected", "The budget automatically rises"], 1, "Critical-path tasks have zero float: any delay moves the finish date unless you crash or fast-track later work."),
  q("mgt-08", PRIORITY, "easy", "In a SMART goal, what does the T stand for?", ["Tested", "Time-bound", "Team-based", "Tracked"], 1, "Specific, Measurable, Achievable, Relevant, Time-bound."),
  q("mgt-09", STAKE, "easy", "In a RACI chart, what does the A stand for?", ["Assigned", "Accountable", "Approved", "Advised"], 1, "Responsible, Accountable, Consulted, Informed. Exactly one person should be accountable for each task."),
  q("mgt-10", STAKE, "medium", "How should you manage a stakeholder with high power but low interest in your project?", ["Manage closely", "Keep satisfied", "Keep informed", "Monitor only"], 1, "On a power/interest grid, high power and low interest means keep them satisfied without overloading them."),
  q("mgt-11", STAKE, "medium", "Two senior stakeholders want conflicting features. What is the best approach?", ["Build both and delay the launch", "Pick the louder stakeholder's request", "Bring them together around shared goals and data, agree criteria, and escalate to the sponsor if still stuck", "Ignore both requests"], 2, "Shared criteria turn a personal conflict into a trade-off decision; the sponsor is the tie-breaker."),
  q("mgt-12", STAKE, "medium", "A client asks for extra scope in the middle of a sprint. What should you do?", ["Add it silently to keep them happy", "Refuse to discuss it", "Acknowledge it, assess the impact and route it through the change process or the next sprint", "Ask the team to work weekends"], 2, "Respect the request, but protect the current commitment by making the impact and trade-off explicit."),
  q("mgt-13", STAKE, "hard", "When should you tell your sponsor that the project will be late?", ["Only once the deadline has passed", "As soon as you're confident it's real, with the impact and options", "Never; fix it quietly", "At the next quarterly review"], 1, "Early, specific bad news with options gives the sponsor time to act. Late surprises destroy trust."),
  q("mgt-14", STAKE, "easy", "Which behaviour is part of active listening?", ["Planning your reply while they talk", "Summarising back what you heard before responding", "Checking your phone", "Interrupting to save time"], 1, "Playing back what you heard confirms understanding and shows the speaker they were heard."),
  q("mgt-15", STAKE, "medium", "A team member keeps missing stand-ups. What is the best first step?", ["Report them to HR", "Raise it publicly in the next stand-up", "Have a private one-to-one to understand why", "Cancel stand-ups"], 2, "Start by understanding the cause privately. There may be a reason you can fix together."),
  q("mgt-16", STAKE, "hard", "In the SBI feedback model, what do the letters stand for?", ["Situation, Behaviour, Impact", "Skill, Benefit, Improvement", "Strength, Barrier, Idea", "Summary, Background, Issue"], 0, "Describe the Situation, the specific Behaviour, and its Impact. It keeps feedback factual, not personal."),
  q("mgt-17", FINPROD, "easy", "Revenue is ₹10 lakh and total costs are ₹7 lakh. What is the profit margin?", ["7%", "30%", "43%", "70%"], 1, "Profit is ₹3 lakh; margin = profit ÷ revenue = 3 ÷ 10 = 30%."),
  q("mgt-18", FINPROD, "medium", "Fixed costs are ₹2,00,000. Each unit sells for ₹500 and costs ₹300 to make. How many units must be sold to break even?", ["400", "667", "1,000", "2,000"], 2, "Each unit contributes 500 − 300 = ₹200. 2,00,000 ÷ 200 = 1,000 units."),
  q("mgt-19", FINPROD, "medium", "It costs ₹2,000 to acquire a customer, who brings ₹250 of gross profit per month. What is the payback period?", ["4 months", "6 months", "8 months", "12 months"], 2, "2,000 ÷ 250 = 8 months to earn back the acquisition cost."),
  q("mgt-20", FINPROD, "hard", "Monthly customer churn is a steady 5%. Roughly how long does the average customer stay?", ["5 months", "12 months", "20 months", "50 months"], 2, "With constant churn, average lifetime ≈ 1 ÷ churn rate = 1 ÷ 0.05 = 20 months."),
  q("mgt-21", FINPROD, "medium", "Which of these is usually an operating expense rather than capital expenditure?", ["Buying a new office building", "A monthly cloud hosting bill", "Purchasing factory machinery", "Acquiring another company"], 1, "Recurring running costs are operating expenses; long-lived assets are capital expenditure."),
  q("mgt-22", FINPROD, "easy", "What is the main purpose of a minimum viable product (MVP)?", ["Ship every planned feature at once", "Test a key assumption with the least effort", "Impress investors with polish", "Avoid talking to users"], 1, "An MVP exists to learn quickly whether the core idea works before investing more."),
  q("mgt-23", FINPROD, "medium", "What does a DAU/MAU ratio measure?", ["Revenue per user", "How often monthly users come back daily (stickiness)", "Total downloads", "Customer support load"], 1, "Daily active ÷ monthly active users shows what share of your monthly users use the product on a typical day."),
  q("mgt-24", FINPROD, "medium", "An A/B test shows version B converting 3% better, with a p-value of 0.4. What should you conclude?", ["B is clearly better; ship it", "The difference is not statistically significant; you can't conclude B is better", "A is better", "The test proves there is no difference"], 1, "A p-value of 0.4 means a difference this size is quite likely by chance. Run longer or accept there's no clear winner."),
  q("mgt-25", FINPROD, "hard", "A funnel has 10,000 visitors, 2,000 sign-ups and 400 paying customers. What is the sign-up-to-paid conversion rate?", ["4%", "20%", "25%", "40%"], 1, "400 ÷ 2,000 = 20%. (Visitor-to-paid would be 4%.)"),
  q("mgt-26", FINPROD, "medium", "Which is the best North Star metric for a food-delivery app?", ["App downloads", "Orders delivered on time per week", "Number of restaurants listed", "Social media followers"], 1, "A North Star metric should capture the value customers get. On-time orders reflect real, repeated value."),
  q("mgt-27", FINPROD, "hard", "What does a positive net present value (NPV) mean for a project?", ["It will definitely make money", "Its discounted future cash flows exceed the investment at the chosen discount rate", "It pays back within one year", "Its revenue is growing"], 1, "NPV compares discounted inflows with the cost. Positive NPV beats the required return, given the assumptions."),
];

/* ─── Engineering ──────────────────────────────────────────────────────────── */

const DSA = "Data structures & algorithms";
const OS = "Operating systems";
const DBMS = "DBMS";
const NET = "Computer networks";
const OOP = "OOP";
const WEB = "Web";

const engineering: BankQuestion[] = [
  q("eng-01", DSA, "easy", "What is the time complexity of binary search on a sorted array?", ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 1, "Each step halves the search range, so it takes about log₂ n steps."),
  q("eng-02", DSA, "easy", "Which data structure works last-in, first-out (LIFO)?", ["Queue", "Stack", "Heap", "Linked list"], 1, "A stack removes the most recently added item first, like a stack of plates."),
  q("eng-03", DSA, "medium", "What is the average-case time to look up a key in a hash table?", ["O(1)", "O(log n)", "O(n)", "O(n²)"], 0, "With a good hash function and load factor, lookups are constant time on average (worst case O(n))."),
  q("eng-04", DSA, "medium", "Which data structure is typically used to implement breadth-first search?", ["Stack", "Queue", "Priority queue", "Hash set only"], 1, "BFS visits nodes level by level, so it needs first-in, first-out order: a queue."),
  q("eng-05", DSA, "hard", "What is the worst-case time complexity of quicksort?", ["O(n log n)", "O(n²)", "O(n)", "O(log n)"], 1, "Consistently bad pivots (e.g. already-sorted input with a first-element pivot) give O(n²)."),
  q("eng-06", DSA, "medium", "Which of these sorting algorithms is stable?", ["Quicksort", "Heap sort", "Merge sort", "Selection sort"], 2, "Merge sort keeps equal elements in their original order. The others don't guarantee it."),
  q("eng-07", DSA, "hard", "How can you detect a cycle in a linked list using O(1) extra space?", ["Store visited nodes in a hash set", "Floyd's slow and fast pointer method", "Sort the list first", "Reverse the list twice"], 1, "A fast pointer moving two steps will meet a slow pointer moving one step if there is a cycle."),
  q("eng-08", OS, "easy", "What do threads of the same process share?", ["Nothing", "Their memory (address space)", "Their stack", "Their program counter"], 1, "Threads share the process's heap and code but each has its own stack and registers."),
  q("eng-09", OS, "medium", "Which of these is NOT one of the four necessary conditions for deadlock?", ["Mutual exclusion", "Hold and wait", "Circular wait", "Starvation"], 3, "The four (Coffman) conditions are mutual exclusion, hold and wait, no preemption and circular wait."),
  q("eng-10", OS, "medium", "When does a page fault occur?", ["When the CPU overheats", "When a program accesses a page not currently in physical memory", "When the disk is full", "When two threads write the same variable"], 1, "The OS must then load the page from disk, which is why many faults slow a program down."),
  q("eng-11", OS, "hard", "Round-robin scheduling with a very large time quantum behaves like which algorithm?", ["Shortest job first", "First-come, first-served", "Priority scheduling", "Multilevel feedback queue"], 1, "If the quantum exceeds every burst, each process runs to completion in arrival order: FCFS."),
  q("eng-12", OS, "medium", "What is a semaphore mainly used for?", ["Compressing files", "Synchronising access to shared resources", "Allocating disk blocks", "Encrypting memory"], 1, "Semaphores are counters that let processes or threads coordinate access to a limited resource."),
  q("eng-13", DBMS, "easy", "What is true of a primary key?", ["It can contain duplicates", "It uniquely identifies each row and cannot be null", "It must be text", "Each table can have many"], 1, "A primary key is unique and non-null; a table has one (possibly made of several columns)."),
  q("eng-14", DBMS, "medium", "In ACID, what does the I stand for?", ["Integrity", "Isolation", "Indexing", "Idempotence"], 1, "Atomicity, Consistency, Isolation, Durability. Isolation keeps concurrent transactions from seeing each other's partial work."),
  q("eng-15", DBMS, "medium", "Which normal form removes transitive dependencies?", ["1NF", "2NF", "3NF", "None"], 2, "3NF requires that non-key columns depend only on the key, not on other non-key columns."),
  q("eng-16", DBMS, "easy", "Which SQL join returns only rows that have matches in both tables?", ["LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "FULL OUTER JOIN"], 2, "An inner join keeps only matching pairs; outer joins also keep unmatched rows."),
  q("eng-17", DBMS, "hard", "What is the main trade-off of adding an index to a table?", ["Faster reads, but slower writes and more storage", "Faster writes, slower reads", "Less storage, slower reads", "No trade-off"], 0, "Every insert or update must also update the index, which costs time and space."),
  q("eng-18", DBMS, "medium", "What is the difference between WHERE and HAVING?", ["They are identical", "HAVING filters groups after aggregation; WHERE filters rows before it", "WHERE only works with joins", "HAVING runs before WHERE"], 1, "Use WHERE on individual rows and HAVING on aggregated results such as COUNT(*) > 5."),
  q("eng-19", NET, "easy", "What is the default port for HTTPS?", ["80", "443", "22", "8080"], 1, "HTTP uses port 80 and HTTPS uses port 443 by default."),
  q("eng-20", NET, "medium", "What does TCP provide that UDP does not?", ["Lower latency", "Reliable, ordered delivery", "Broadcast support", "No connection setup"], 1, "TCP retransmits lost packets and reorders them; UDP is faster but gives no such guarantees."),
  q("eng-21", NET, "easy", "What does DNS do?", ["Encrypts traffic", "Translates domain names into IP addresses", "Assigns MAC addresses", "Balances server load"], 1, "DNS is the internet's address book: it resolves names like example.com to IP addresses."),
  q("eng-22", NET, "hard", "At which OSI layer do routers mainly operate?", ["Data link (2)", "Network (3)", "Transport (4)", "Application (7)"], 1, "Routers forward packets between networks using IP addresses, which is layer 3."),
  q("eng-23", OOP, "easy", "What does encapsulation mean?", ["Inheriting from many classes", "Bundling data with the methods that use it and restricting direct access", "Running code in parallel", "Converting objects to JSON"], 1, "Encapsulation hides internal state behind a public interface, so it can only change in controlled ways."),
  q("eng-24", OOP, "medium", "Method overriding is an example of what?", ["Compile-time polymorphism", "Runtime polymorphism", "Encapsulation", "Composition"], 1, "The method that runs is chosen at runtime from the object's actual class."),
  q("eng-25", OOP, "hard", "What does the Liskov substitution principle say?", ["Classes should have one reason to change", "Subclasses should work anywhere the base class is expected without breaking behaviour", "Depend on abstractions, not concretions", "Interfaces should be small"], 1, "If code works with a base type, it should keep working when given any subtype."),
  q("eng-26", WEB, "easy", "What does HTTP status 404 mean?", ["Server error", "Not found", "Unauthorised", "Redirect"], 1, "404 means the server couldn't find the requested resource."),
  q("eng-27", WEB, "medium", "Which HTTP method is idempotent by definition?", ["POST", "PUT", "POST and PATCH", "None of these"], 1, "Sending the same PUT twice leaves the resource in the same state. POST and PATCH aren't guaranteed to."),
  q("eng-28", WEB, "medium", "What is CORS?", ["A CSS layout system", "A browser mechanism that lets a server allow requests from other origins", "A database replication method", "A compression format"], 1, "Browsers block cross-origin requests by default; CORS headers tell the browser which origins are allowed."),
  q("eng-29", WEB, "hard", "Which is the most effective defence against cross-site scripting (XSS)?", ["Using HTTPS", "Escaping untrusted output for its context, backed by a Content Security Policy", "Hashing passwords", "Rate limiting"], 1, "XSS happens when untrusted data is run as code. Context-aware escaping stops it; CSP limits the damage."),
  q("eng-30", WEB, "medium", "What does the httpOnly flag on a cookie do?", ["Sends it only over HTTP, never HTTPS", "Stops JavaScript from reading it", "Makes it expire when the tab closes", "Shares it across all domains"], 1, "httpOnly cookies can't be read by document.cookie, which protects session tokens from XSS theft."),
];

export const QUESTION_BANKS: Record<BankTrack, BankQuestion[]> = { aptitude, communication, management, engineering };

/** Topics per track, in display order (used by the start form). */
export const TRACK_TOPICS: Record<BankTrack, string[]> = Object.fromEntries(
  BANK_TRACKS.map((t) => [t, [...new Set(QUESTION_BANKS[t].map((x) => x.topic))]]),
) as Record<BankTrack, string[]>;

export const ALL_BANK_QUESTIONS: BankQuestion[] = BANK_TRACKS.flatMap((t) => QUESTION_BANKS[t]);
