/**
 * People: roles, traits, names, candidate blurbs, alumni fates and the short
 * quips that float over heads in the lab view.
 */

/** @typedef {'undergrad'|'grad'|'tech'|'postdoc'|'manager'} RoleId */

export const ROLES = {
  undergrad: {
    label: 'Undergrad',
    salary: 0,
    supplies: 500,
    output: 0.35,
    hireCost: 0,
    blurb: "Works for 'experience' and a letter. Mostly the letter.",
  },
  grad: {
    label: 'Grad Student',
    salary: 4300,
    supplies: 1400,
    output: 0.7,
    hireCost: 0,
    blurb: "Five to seven years of 'training'. The stipend was last adjusted in 2009.",
  },
  tech: {
    label: 'Technician',
    salary: 5100,
    supplies: 1400,
    output: 0.9,
    hireCost: 1500,
    blurb: 'The only person who knows where anything is. Paid accordingly (badly).',
  },
  postdoc: {
    label: 'Postdoc',
    salary: 6700,
    supplies: 1500,
    output: 1.45,
    hireCost: 4000,
    blurb: 'A PhD, five years of experience, and the salary of a moderately successful barista.',
  },
  manager: {
    label: 'Lab Manager',
    salary: 7200,
    supplies: 300,
    output: 0.25,
    hireCost: 3000,
    blurb: "Orders things, fixes things, absorbs your email. The lab's load-bearing wall.",
  },
};

/** Share of the candidate pool per role. */
export const ROLE_WEIGHTS = { grad: 34, postdoc: 22, tech: 18, undergrad: 18, manager: 8 };

/**
 * One trait per person. Effect keys are read in sim/formulas.js:
 *   out        multiplier on data output
 *   moraleMo   morale change per month (self)
 *   labMorale  morale change per month (everyone)
 *   write      extra writing effort per month (papers and grants)
 *   quitAt     morale below which they may quit (default 12; 0 = never quits)
 *   noBurnout  never burns out
 *   mishap     monthly chance of losing a little data
 *   paperOdds  added to paper acceptance odds
 *   repMo      impact points earned per month by being impressive in public
 */
export const TRAITS = {
  golden: {
    name: 'Golden Hands',
    desc: "Experiments simply work for them. Nobody knows why. They don't either.",
    out: 1.25,
  },
  cursed: {
    name: 'Cursed Hands',
    desc: "Has contaminated things that weren't in the room.",
    out: 0.78,
  },
  owl: {
    name: 'Night Owl',
    desc: 'Does their best work at 3 AM. Also their worst.',
    out: 1.12,
    moraleMo: -0.3,
  },
  figures: {
    name: 'Makes the Figures',
    desc: "Knows what 'kerning' is. Will tell you.",
    write: 0.3,
  },
  pizza: {
    name: 'Free-Pizza Radar',
    desc: 'Can detect a catered seminar from two buildings away.',
    moraleMo: 0.8,
  },
  linkedin: {
    name: 'LinkedIn in Another Tab',
    desc: "Has 'Open to Work' visible to recruiters only. So they believe.",
    quitAt: 30,
  },
  sunk: {
    name: 'Sunk Cost',
    desc: "'I've come too far to quit now.' They have said this since year two.",
    quitAt: 0,
  },
  baker: {
    name: 'Stress Baker',
    desc: 'The worse the data, the better the banana bread.',
    labMorale: 0.4,
  },
  labeler: {
    name: 'Labels Nothing',
    desc: "'I'll remember which tube is which.' Reader: they did not.",
    out: 1.06,
    mishap: 0.05,
  },
  stats: {
    name: 'Actually Knows Statistics',
    desc: "Says 'that is not what a p-value is' out loud, in meetings.",
    paperOdds: 0.03,
  },
  fourmin: {
    name: 'Replies in 4 Minutes',
    desc: 'At any hour. You find this convenient and try not to think about it.',
    out: 1.1,
    moraleMo: -0.4,
  },
  hobby: {
    name: 'Has a Hobby',
    desc: 'Leaves at 5 PM to do pottery. Suspiciously well-adjusted.',
    out: 0.95,
    noBurnout: true,
    moraleMo: 0.6,
  },
  seminar: {
    name: 'Asks Good Questions',
    desc: "'More of a comment than a question' and then, astonishingly, a good one.",
    repMo: 0.03,
  },
  prompt: {
    name: 'Prompt Whisperer',
    desc: "Their methods section is flawless. Their browser history is one very long chat.",
    write: 0.25,
    mishap: 0.02,
  },
};

export const TRAIT_IDS = Object.keys(TRAITS);

export const FIRST_NAMES = [
  'Priya', 'Wei', 'Marcus', 'Sofia', 'Dmitri', 'Aisha', 'Kenji', 'Lucia', 'Tobias', 'Ngozi',
  'Hannah', 'Arjun', 'Mei', 'Carlos', 'Fatima', 'Jonas', 'Yuki', 'Amara', 'Ravi', 'Elena',
  'Sam', 'Noor', 'Diego', 'Ingrid', 'Kwame', 'Chloe', 'Hiro', 'Zainab', 'Mateo', 'Anika',
  'Ben', 'Leila', 'Seun', 'Tess', 'Minjun', 'Greta', 'Omar', 'Nadia', 'Felix', 'Ximena',
];

export const LAST_NAMES = [
  'Okafor', 'Chen', 'Ramirez', 'Novak', 'Patel', 'Kim', 'Andersson', 'Haddad', 'Nakamura',
  'Osei', 'Fischer', 'Silva', 'Kowalski', 'Nguyen', 'Abdi', 'Rossi', 'Park', 'Mwangi',
  'Petrov', 'Garcia', 'Sharma', 'Lindqvist', 'Tanaka', 'Alvarez', 'Bianchi', 'Yilmaz',
  'Dubois', 'Ito', 'Mensah', 'Schmidt',
];

export const CANDIDATE_BLURBS = {
  grad: [
    'Rotation went well. Did not ask about work-life balance, which worries you slightly.',
    "Wants to 'cure cancer'. You do not have the heart.",
    'Chose your lab over one with a ping-pong table. The pressure is on.',
    "Their previous PI's letter reads, in full: 'Fine.'",
    'Has read all of your papers. Has questions about Figure 3.',
    "Says they are 'passionate about science'. The stipend is non-negotiable anyway.",
    'Asked how long students usually take to graduate. You changed the subject expertly.',
  ],
  postdoc: [
    "Three first-author papers. Asks about 'a path to independence'. You nod as though one exists.",
    "Fled a famous lab. Flinches when you say 'quick question'.",
    'On the faculty job market for the third year. Still laughs, but differently.',
    'Brings their own antibodies and a fellowship application. Marry them (professionally).',
    "Asked about the salary. You said 'NIH scale'. A silence followed.",
    'Fourth postdoc. Describes it as a career. You both look at the floor.',
  ],
  tech: [
    'Fifteen years of experience. Will be supervised by someone with zero.',
    'Applying to grad school next cycle. You will have them for eighteen months, tops.',
    'Has outlasted four PIs. Knows which freezer the bodies are in. Figuratively. Mostly.',
    "Their reference said 'do NOT let this one go' and then cried a little.",
    'Can fix the centrifuge by looking at it sternly.',
  ],
  undergrad: [
    "Pre-med. Needs 'research hours' and a letter by spring.",
    'Emailed forty labs. You were the one who replied. You do not mention this.',
    'Has never held a pipette, but has strong opinions about it.',
    'Enthusiastic. Asked if the mice have names. (They do now.)',
    'Will work for course credit, which the registrar will then lose.',
  ],
  manager: [
    'Ran a lab twice this size. Left when the PI went to industry. Makes spreadsheets for fun.',
    'Negotiates with vendors like a hostage specialist.',
    'Once got a reimbursement approved in under a month. Refuses to say how.',
  ],
};

/** What became of them. Keyed by how they left. {y} = years in the lab, {last} = surname. */
export const ALUMNI_FATES = {
  graduated: [
    'Defended. The thesis acknowledgments thank the coffee machine before you.',
    'Graduated after {y} years. Now a postdoc. Sends you memes about it.',
    "Dr. {last} now. Went into consulting. Uses 'leverage' as a verb.",
    'Defended, slept for two weeks, joined a biotech. Glowing.',
    "Graduated. Their thesis is cited once, by their mother's Facebook post.",
  ],
  industry: [
    'Senior Scientist at a company named like a vowel-less sneeze. Has weekends.',
    'Left for industry. Tripled their salary. Sends a fruit basket every December, pointedly.',
    "Now a 'wet-lab validation specialist' at an AI company. The AI has the ideas. They have dental.",
  ],
  placed: [
    "Assistant Professor now. Called last week to ask if it is 'always like this'. It is.",
    'Got the faculty job. 412 applicants. They still do not know why it was them.',
  ],
  quit: [
    'Quit to open a bakery. The bakery is doing better than your lab.',
    "Left 'to pursue other opportunities'. The opportunity was sleep.",
    'Now works in science policy. Their job is to be ignored, professionally.',
    'Left science. Teaches high school. Is, by all accounts, happy. You try not to dwell on it.',
  ],
  medschool: [
    "Got into med school. Your letter called them 'adequate' in four different ways.",
    'Now at a startup putting AI in toasters. Earns more than you.',
    'Switched majors to philosophy after one semester of western blots. Understandable.',
  ],
  moved: [
    'Left for grad school. You wrote the letter. You meant every word, which made it harder.',
    'Took a job at the core facility. Still fixes your centrifuge, out of pity.',
    'Left for a biotech with a ping-pong table. Says the table is never used. Says it wistfully.',
  ],
  fired: [
    "Let go. HR called it 'a transition'. The transition was to the lab next door, at higher pay.",
    'Let go. Left a one-star review of the lab on a site you did not know existed.',
  ],
  poached: [
    'Moved to the core facility. Now bills you $95 an hour for what they used to do for free.',
    'Took the job down the hall. Waves at you. It is somehow worse than if they had not.',
  ],
};

/** Canvas speech bubbles. Uppercase, at most 14 characters (3x5 pixel font). */
export const QUIPS = {
  work: [
    'P=0.051', 'N=3?', 'WHY', 'IT WORKED?!', 'AGAIN.', 'BLOT #47', 'FREE PIZZA?', 'WHERE IS IT',
    'WHO TOOK MY', 'ONE MORE REP', 'SIGNIFICANT!', 'BANDS!', 'NO BANDS', 'WRONG TUBE', 'COFFEE',
    'FAILED PCR', 'IS IT 5 YET', 'MORE CELLS', 'FIGURE S47', 'HMM.', 'OUT OF TIPS', 'WHO LABELED',
    'IT IS SUNDAY', 'GEL RAN OFF', 'NEED N=4', 'OOPS', 'EUREKA?', 'ARTIFACT', 'BACKORDERED',
    'ASK THE AI', 'THE AI SAID', 'CONTROL DIED',
  ],
  sad: ['WHY AM I HERE', 'LINKEDIN...', '(SCREAMS)', 'SIGH', 'I AM FINE', 'HELP', 'YEAR 6...', 'SEND SNACKS'],
  happy: ['IT WORKED!', 'BANDS!', 'NICE', 'SCIENCE!', 'YES!', 'REPLICATED!'],
  pi: {
    bench: ['I STILL GOT IT', 'WHERE ARE TIPS', 'WHO MOVED IT', 'LIKE OLD TIMES'],
    write: ['HOWEVER,', 'NOVEL...', 'ROBUST...', 'DELVE? NO.', 'MOREOVER,'],
    grants: ['INNOVATIVE', 'AIM 2B...', 'PAGE LIMIT', 'SYNERGY', 'PARADIGM'],
    mentor: ['GOOD QUESTION', 'TRY AGAIN', 'HAVE U SLEPT', 'SHOW ME'],
    rest: [],
  },
};
