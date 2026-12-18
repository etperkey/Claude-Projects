/**
 * Catalog: journals, grant mechanisms and equipment. All balance numbers that
 * belong to a specific item live here; global tuning lives in sim/config.js.
 */

/** Journal tiers, best first. */
export const JOURNALS = {
  glam: {
    label: 'Glam journal',
    names: ['Nurture', 'Sell', 'Prestige Letters', 'Nurture Communications Biology Reports'],
    blurb: 'Career-making. Accepts 8% of submissions and 100% of the editor\'s friends.',
    data: 55,
    effort: 5,
    reviewMonths: 5,
    accept: 0.08,
    revise: 0.3,
    reviseData: 12,
    impact: 10,
    apc: 11690,
  },
  solid: {
    label: 'Respectable journal',
    names: [
      'Journal of Reasonable Findings', 'Blood, Sweat & Tears', 'J. Exp. Mediocrity',
      'eLifeless', 'Current Opinion in Arguing', 'PNAS (Probably Not A Scoop)',
    ],
    blurb: 'Read by people in your field, which is to say eleven people.',
    data: 26,
    effort: 3.5,
    reviewMonths: 4,
    accept: 0.38,
    revise: 0.5,
    reviseData: 7,
    impact: 4,
    apc: 4200,
  },
  low: {
    label: 'Society journal',
    names: [
      'Acta Obscura B', 'Frontiers in Frontiers', 'Scientific Retorts', 'PLOS Whatever',
      'Annals of Incremental Progress', 'Journal of Results (General)',
    ],
    blurb: 'It counts. That is the nicest thing anyone will say about it.',
    data: 12,
    effort: 2,
    reviewMonths: 3,
    accept: 0.72,
    revise: 0.5,
    reviseData: 3,
    impact: 1.5,
    apc: 2100,
  },
  pred: {
    label: 'Predatory journal',
    names: [
      'Intl. Journal of Advanced Science & Reports (and Beyond)',
      'Global Journal of World Research International',
      'Journal of Journals',
    ],
    blurb: "'Greetings of the day!!' Acceptance guaranteed. The tenure committee can read, though.",
    data: 3,
    effort: 0.5,
    reviewMonths: 1,
    accept: 1,
    revise: 0,
    reviseData: 0,
    impact: 0.3,
    apc: 2999,
  },
};

export const JOURNAL_ORDER = ['glam', 'solid', 'low', 'pred'];

/**
 * Grant mechanisms.
 *   total/months  award size and how long it pays out
 *   base          success rate before modifiers
 *   data          preliminary data spent on the application
 *   effort        writing effort needed
 *   always        always on offer (others rotate in and out)
 *   federal       hit by shutdowns, paylines and keyword scans
 */
export const GRANTS = {
  r01: {
    name: 'NIH R01',
    tag: 'The big one',
    blurb: 'Five years of funding. Four of them spent applying for the next one.',
    total: 1250000,
    months: 60,
    base: 0.11,
    data: 22,
    effort: 6,
    reviewMonths: 6,
    always: true,
    federal: true,
  },
  r21: {
    name: 'NIH R21',
    tag: 'High-risk, high-reward*',
    blurb: '*Requires three years of preliminary data proving it is neither.',
    total: 275000,
    months: 24,
    base: 0.13,
    data: 10,
    effort: 3.5,
    reviewMonths: 5,
    always: true,
    federal: true,
  },
  career: {
    name: 'Early-Career Award',
    tag: 'Mentored (in theory)',
    blurb: 'Your mentor is thrilled for you, and unreachable. Only open in your first three years.',
    total: 450000,
    months: 36,
    base: 0.2,
    data: 8,
    effort: 3.5,
    reviewMonths: 5,
    federal: true,
    untilMonth: 36,
  },
  pilot: {
    name: 'Internal Pilot Award',
    tag: 'Seed money',
    blurb: 'A 30-page application for $40K. The progress report is longer.',
    total: 40000,
    months: 12,
    base: 0.4,
    data: 3,
    effort: 1.5,
    reviewMonths: 2,
  },
  found: {
    name: 'Disease Foundation Grant',
    tag: 'Bake-sale funded',
    blurb: 'Needs a lay summary a golden retriever could follow, and 14 letters of support.',
    total: 150000,
    months: 24,
    base: 0.2,
    data: 8,
    effort: 2.5,
    reviewMonths: 3,
  },
  dod: {
    name: 'DoD Research Program',
    tag: 'Do not ask',
    blurb: 'Surprisingly well funded. Do not ask what the acronym on page 3 stands for.',
    total: 600000,
    months: 36,
    base: 0.12,
    data: 16,
    effort: 5,
    reviewMonths: 6,
    federal: true,
  },
  pharma: {
    name: 'Pharma Sponsored Research',
    tag: 'Strings Attached LLC',
    blurb: 'They own the data, the reagents and arguably you. Negative results are archived in a volcano. Slows your own work 8%.',
    total: 300000,
    months: 24,
    base: 0.33,
    data: 8,
    effort: 2,
    reviewMonths: 2,
  },
  conj: {
    name: 'Conjecture Verification Grant',
    tag: 'The AI has ideas',
    blurb: 'A model had 31,000 ideas last night and cannot hold a pipette. $120K to test one of them. Results are public in six months, whatever they are.',
    total: 120000,
    months: 6,
    base: 0.38,
    data: 4,
    effort: 1.5,
    reviewMonths: 1,
  },
  maha: {
    name: 'Wellness Freedom Challenge Grant',
    tag: 'Do your own research',
    blurb: 'From the new Office of Doing Your Own Research. Must include a raw-milk arm. Your name goes in the press release.',
    total: 100000,
    months: 12,
    base: 0.7,
    data: 2,
    effort: 1,
    reviewMonths: 1,
    federal: true,
    fixedOdds: true,
  },
  bill: {
    name: 'Tech Billionaire Whim Fund',
    tag: 'Audacious',
    blurb: 'He read half a book about mitochondria on a jet. He has questions, and two million dollars.',
    total: 2000000,
    months: 48,
    base: 0.03,
    data: 5,
    effort: 1.5,
    reviewMonths: 1,
    whim: true,
  },
};

/** Mechanisms that rotate through the opportunities list, with relative frequency. */
export const ROTATING = { pilot: 30, found: 24, conj: 18, pharma: 12, dod: 10, maha: 8 };

/**
 * Equipment. Effects are lab-wide.
 *   data       added to the data multiplier
 *   service    monthly service contract
 *   morale     morale per month for everyone
 *   write      writing effort per month
 */
export const GEAR = {
  coffee: {
    name: 'Espresso Machine',
    cost: 1800,
    service: 0,
    morale: 1.5,
    blurb: 'The most cited instrument in the lab.',
  },
  pcr: {
    name: 'Thermocycler',
    cost: 9000,
    service: 0,
    data: 0.08,
    blurb: 'Heats things, cools things, displays ERROR 32. Nobody has the manual.',
  },
  minus80: {
    name: '-80 Freezer',
    cost: 14000,
    service: 0,
    data: 0.06,
    blurb: 'Holds ten years of samples. Its alarm only sounds between 2 and 4 AM.',
  },
  copilot: {
    name: 'AI Lab Assistant',
    cost: 0,
    service: 600,
    write: 0.45,
    blurb: 'Drafts anything in seconds. Cites papers with great confidence. Some of them exist.',
  },
  seq: {
    name: 'Sequencer',
    cost: 120000,
    service: 1200,
    data: 0.14,
    blurb: 'Generates four terabytes a week that someone will definitely analyze.',
  },
  flow: {
    name: 'Flow Cytometer',
    cost: 190000,
    service: 1800,
    data: 0.18,
    blurb: 'Eighteen colors. Compensation takes longer than the experiment.',
  },
  robot: {
    name: 'Pipetting Robot',
    cost: 85000,
    service: 500,
    data: 0.12,
    blurb: "Never tired, never sad, never asks about authorship. The students named it Kevin.",
  },
  scope: {
    name: 'Confocal Microscope',
    cost: 280000,
    service: 2500,
    data: 0.22,
    glam: 0.04,
    blurb: 'Makes the pretty pictures that glam journals put on covers. Booked solid by a lab that is not yours.',
  },
};

export const GEAR_ORDER = ['coffee', 'pcr', 'minus80', 'copilot', 'robot', 'seq', 'flow', 'scope'];

export const FIELDS = {
  immuno: {
    label: 'Cancer immunology',
    x: [
      'exhausted T cells', 'tumor-associated macrophages', 'the germinal center', 'regulatory T cells',
      'B-cell lymphoma', 'the tumor microenvironment', 'CXCR4 signaling', 'bispecific antibodies',
    ],
    y: ['immune evasion', 'checkpoint blockade response', 'lymphoma dissemination', 'T-cell exhaustion'],
  },
  neuro: {
    label: 'Neuroscience',
    x: [
      'hippocampal place cells', 'microglia', 'the default mode network', 'dopamine neurons',
      'larval zebrafish', 'one very famous patient', 'cortical layer 5',
    ],
    y: ['memory consolidation', 'sleep', 'decision-making', 'anxiety-like behavior'],
  },
  micro: {
    label: 'The microbiome',
    x: [
      'the gut microbiome', 'a single Bacteroides strain', 'fecal transplants', 'the skin virome',
      'kombucha', 'germ-free mice', 'an unculturable anaerobe',
    ],
    y: ['host metabolism', 'mood', 'longevity', 'more or less everything'],
  },
  comp: {
    label: 'Computational biology',
    x: [
      'a foundation model', 'single-cell atlases', 'batch effects', 'a benchmark of benchmarks',
      'UMAP embeddings', 'a pipeline nobody else can install', 'synthetic data',
    ],
    y: ['cell fate', 'drug response', 'differential expression', 'reviewer satisfaction'],
  },
};

export const PAPER_TITLES = [
  '{X} in {Y}: friend or foe?',
  'A single-cell atlas of {X} (please cite)',
  'Revisiting the role of {X} in {Y}',
  'An unexpected role for {X} in {Y}',
  '{X} and {Y}: it is complicated',
  'Toward a unified theory of {X} (Part 1 of ?)',
  'Spatial multi-omics confirms the existence of {X}',
  'Mechanisms linking {X} to {Y}, to be determined in future studies',
  'Deep learning predicts {Y} from {X} (in this dataset)',
  '{X} as a driver of {Y} in mice (n = 3)',
  'Is it {X}? It is always {X}',
  '{X}, {Y}, and the limits of a five-year grant cycle',
  'A language model conjectured a role for {X} in {Y}; we held the pipette',
];

export const GRANT_TITLES = [
  'Mechanisms of {Y}: the role of {X}',
  'Targeting {X} to overcome {Y}',
  'Defining the axis between {X} and {Y}',
  'A systems approach to {X} (now with AI)',
  '{X} in {Y}: renewal of a renewal',
];
