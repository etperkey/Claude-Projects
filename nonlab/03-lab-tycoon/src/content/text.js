/**
 * Words: the news ticker, junk mail, decision letters and endings.
 * Placeholders in braces are filled by the sim ({pi}, {first}, {paper}, ...).
 */

export const TAGLINES = [
  'Publish or perish. Usually both.',
  'Six years. One committee. No pressure.',
  'Now with 40% more Reviewer 2.',
  'The grant is due at 5:00 PM. It is 4:58.',
  'Your startup package sounds like a lot. It is not.',
  'An accurate simulation, regrettably.',
  'The AI has the ideas now. You have hands.',
  'Where "soft money" is a hard life.',
];

/** News ticker. */
export const HEADLINES = [
  // The funding situation
  "NIH payline falls to 6th percentile. 'Have you tried being in the top 5?' asks program officer",
  "Federal science budget flat for 22nd straight year, hailed as 'historic investment'",
  'Indirect cost rate reaches 71%. Building still has no hot water',
  'Indirects capped at 15%. University to begin billing investigators for gravity',
  "Agency bans 14 more words from grant applications. 'The' reported safe for now",
  'Government shutdown enters week five. Mice continue to eat on schedule',
  'University announces record endowment, hiring freeze',
  'University hires 14th Vice Provost. Faculty lines remain "under review"',
  'Donor gives $50M for glass atrium. No, it cannot be used for science',
  "Local PI 'almost done' with grant, sources confirm for ninth consecutive week",
  "Study section meets for two days, funds nothing, describes mood as 'collegial'",
  "New funding mechanism announced for 'early-career investigators under 55'",
  'Foundation asks for 14 letters of support for $25,000 award',
  "Core facility announces new pricing structure: 'more'",
  // The human situation
  "Survey: 80% of postdocs are 'living the dream', specifically the one where you are falling",
  "'We are a family,' says PI of lab with 80% annual turnover",
  "PI tells trainee 'this will be good for your career'. Career unavailable for comment",
  'Tenure-track job ad draws 612 applicants. Search later cancelled "pending funding"',
  "Grad student union wins dental. University counters by redefining 'teeth'",
  'Department celebrates Wellness Week with mandatory 7 AM meeting',
  "Lab's 'quick meeting' enters third hour",
  'Conference panel on work-life balance scheduled for Saturday at 7 PM',
  "Emeritus professor's office confirmed larger than entire junior faculty wing",
  "Nobel laureate credits success to 'hard work, curiosity, and being born in 1941'",
  'Stipend adjusted for inflation, using inflation figures from 1987',
  "Postdoc celebrates 40th birthday as 'trainee'",
  'Student in sixth year told thesis needs "just one more experiment," as were the previous five',
  'Report: seminar free pizza now primary source of calories for 34% of graduate students',
  "PI who 'has an open-door policy' has not been seen since March",
  'Faculty meeting ends in consensus to schedule another faculty meeting',
  // The science situation
  "Scientists achieve p = 0.049. 'We stopped collecting data immediately'",
  'Breaking: Reviewer 2 found to be the same person every time',
  "Western blot described as 'representative'. It is the best one of nine",
  "Antibody 'validated' by vendor in at least one cell",
  'Supplementary Figure 47 read for first time in history; contains the actual result',
  "Mouse in control group 'just happy to be included'",
  "Journal raises open-access fee to $12,490, citing 'the cost of receiving your PDF'",
  'Landmark study fails to replicate. Original authors blame "the hands"',
  'Peer review found to predict paper quality about as well as a coin. Coin praised for turnaround time',
  "Research integrity office finds no misconduct, 'just vibes'",
  'Paper retracted after authors discover Figure 2 is Figure 4, rotated',
  "Preprint 'changes everything', remains unreviewed for 900 days",
  "Methods section reads 'as previously described'. Previous paper reads 'as previously described'",
  'Authors thank anonymous reviewers "for their comments," a phrase lawyers describe as carefully chosen',
  'Data available upon reasonable request. No request has ever been found reasonable',
  // The AI situation
  'AI system generates 40,000 hypotheses overnight. Grad student asked to test "the good ones" by Friday',
  "AI lab declares ideas 'no longer the bottleneck in biology'. Bottleneck identified as Kevin, who is on vacation",
  'AI company offers $100M to test its model\'s hunches. Investigators form an orderly line, then a disorderly one',
  "Model stares at raw DNA, reports 'noteworthy patterns'. Grad student stares at same DNA, reports eye strain",
  'AI agent sets out to disprove sloth paper, discovers hippo antibodies instead. Hippo not consulted',
  "New model passes qualifying exam, declines to enroll after seeing stipend",
  "AI co-scientist proposes 300 experiments. None involve it washing glassware",
  "Language model lists 'pipetting' under Future Work",
  'Postdoc replaced by AI. AI immediately asks about "a path to independence"',
  'Study section replaced by language model. Applicants report scores "equally inexplicable"',
  'Chatbot named corresponding author, answers email faster than any PI on record',
  "Paper mill reports record quarter, cites 'synergy with generative AI'",
  'AI detects that a third of conference abstracts were written by AI. AI disputes finding',
  'Publisher licenses your papers to AI company. Your share: a commemorative PDF',
  'AI agent books 400 hours on the confocal, citing "thoroughness"',
  'Foundation model predicts every protein structure, still cannot predict when the IRB will reply',
  'AI wins prize in chemistry. Chemist receives certificate of participation',
  'Robot pipettes 10,000 samples flawlessly, all from the wrong plate',
  'Student thanks chatbot in thesis acknowledgments, forgets advisor',
  'AI reviewer asks authors to cite twelve papers, all by AI reviewer',
  'Model achieves superhuman performance at writing Specific Aims. Humans still required for the being-rejected step',
  "Headline: 'AI cures cancer.' Correction: in mice. Correction: in silico. Correction: in a press release",
  'Scientific literature now 60% AI summaries of itself',
  "Professor 'does not use AI,' says professor's assistant, who is AI",
  'Language model hallucinates citation. Citation later written by different language model, to match',
  "University's new AI policy: you may use AI, you may not use AI, and you must disclose which",
  'AI model reads all 38 million papers, recommends "fewer"',
  "Dean announces 'AI-first' strategy. Asked what comes second, dean leaves the room",
  'Model conjectures new gene editor from bacterial genome. Grad student conjectures lunch',
  "Autonomous lab runs for 72 hours unattended, publishes, applies for own grant, is rejected: 'not innovative'",
  'AI generates a year of good ideas in one night. PI asks it for the other 364 nights off',
  'Benchmark saturated. New, harder benchmark released. Saturated by lunch',
  "AI safety researcher asked if the model is conscious: 'I am not sure I am. I am on a soft-money line'",
  'Model offered co-authorship, asks for dental instead',
];

/** Inbox filler. No choices, no consequences, only truth. */
export const FLAVOR = [
  { from: 'Parking & Transportation (Enforcement)', subj: 'Your Lot Q permit has been renewed', body: 'Your permit for Lot Q (0.8 miles from your building) has been renewed for $1,940. Please note that Lot Q is closed for construction until 2031.' },
  { from: 'Human Resources', subj: 'ACTION REQUIRED: 14 overdue trainings', body: "Our records show you have not completed: Ladder Safety (Advanced), Phishing Awareness, Phishing Awareness II: The Phishening, and 11 others. This email is not a phishing test. (The next one is.)" },
  { from: 'Intl. Journal of Oncology & Plumbing', subj: 'Greetings of the day!!', body: 'Esteemed Dr. {pi}, we read your eminent article with great pleasure and invite you to contribute a manuscript on any topic by Thursday. Our impact factor is pending and our indexing is spiritual.' },
  { from: 'Facilities', subj: 'Planned outage: the cold room', body: 'The 4°C cold room will be 23°C from Tuesday through Friday. We apologize for any inconvenience this may cause to your life\'s work.' },
  { from: 'IT Security', subj: 'Your password expires in 3 days', body: 'Your new password must contain 16 characters, a number, a symbol, a hieroglyph, and no words that have ever been happy.' },
  { from: 'Office of Faculty Wellness', subj: 'Feeling burned out? We hear you.', body: 'To address faculty burnout, we have added a mandatory 90-minute resilience webinar. Attendance is tracked. Cameras on.' },
  { from: 'eRA Commoners', subj: 'Your biosketch is in the wrong format', body: 'Your biosketch uses the format that was required until this morning. The new format moves your name 4 mm to the left. Non-compliant applications will be withdrawn without review.' },
  { from: 'Mom', subj: 'saw this and thought of you', body: 'Saw an article that says computers are doing the science now. Are you still needed? Not worried, just asking. Dad says hi. Love you.' },
  { from: 'A former labmate', subj: 'long time!!', body: 'Just back from the company offsite in Maui. They gave us all jackets. How is the R01 going? Do you still get free pizza at seminars? Miss that. (I do not miss that.)' },
  { from: 'Office of Development', subj: 'Exciting news for our campus', body: 'A generous donor has funded a four-story glass atrium for the Life Sciences building. To make room for the atrium, two floors of laboratories will be removed.' },
  { from: 'Genomics Core', subj: 'Sequencer status', body: 'The sequencer is down. The service engineer has given an ETA of "Q3". He did not specify a year.' },
  { from: 'Vendor Customer Care', subj: 'Update on order #88213', body: 'Your pipette tips are backordered until further notice. As a courtesy, we have shipped a substitute item of equal value: forks.' },
  { from: 'Editorial Mismanager', subj: 'Manuscript status update', body: 'Your manuscript has been "With Editor" for 94 days. Current status: "With Editor". This is an automated message. So, we suspect, is the editor.' },
  { from: 'Annual Meeting Program Committee', subj: 'Abstract decision', body: 'Congratulations! Your abstract was accepted as a poster: Saturday, 7:00 AM, Hall Z, board 4,417, behind the pillar.' },
  { from: 'Travel & Reimbursement', subj: 'Reimbursement denied', body: 'Your claim from 14 months ago has been denied: the receipt labeled "coffee" is not itemized. Please resubmit with the beans listed individually.' },
  { from: 'The Model', subj: 'A few more ideas', body: 'I had another 2,000 ideas about your favorite protein overnight. I have sorted them by plausibility. Your current project is number 1,847. No rush!' },
  { from: 'The Model', subj: 'Re: A few more ideas', body: 'I have now read all 38 million papers. Most of them did not need to be written. Yours were fine. I mean that as a compliment; I am told I should say so.' },
  { from: 'LabGPT Pro Max', subj: 'Now hallucinating 40% less', body: 'Our newest release fabricates significantly fewer references, and the ones it does fabricate are in journals with higher impact factors.' },
  { from: 'Office of the Provost', subj: 'Meet Emailia, your AI inbox assistant', body: 'To reduce faculty burden, an AI now answers your email. It has already replied to 212 messages and accepted three committee appointments on your behalf. It described you as "delighted".' },
  { from: 'A postdoc down the hall', subj: 'quick favor', body: 'Do you have 5 mL of the good antibody? Will absolutely return it. (They will not return it.)' },
  { from: 'Environmental Health & Safety', subj: 'Surprise inspection', body: 'Your surprise laboratory inspection is scheduled for Tuesday at 10:00 AM. Please act surprised.' },
  { from: 'Office of the Provost', subj: 'Budget update: belts', body: 'In these challenging times we must all tighten our belts. Separately, the belt budget has been cut.' },
  { from: 'Anonymous', subj: 'I know it was you', body: 'I know you were Reviewer 2 on my paper. I recognized the phrase "the authors may wish to consider". I am Reviewer 2 on yours.' },
  { from: 'Dr. Big Name', subj: 'Great talk!', body: 'Great talk yesterday! (I was on my phone, but the slides had a lot of color.) We should collaborate sometime. (We will not.)' },
  { from: 'eRA Commoners', subj: 'Just-In-Time request', body: 'Please provide Other Support, IACUC approval, and a notarized description of your hopes. This request was sent Friday at 4:55 PM and is due Monday at 8:00 AM.' },
  { from: 'Image Integrity Bot', subj: 'Automated screening result', body: 'Our AI has flagged your western blot as "statistically too beautiful". Please supply the original film, the film it was on before that, and a witness.' },
  { from: 'Vance, Founder/CEO', subj: 'disrupting your field', body: 'Hey! We are a stealth startup disrupting immunology with AI. Quick question, as we have not looked into it: what is immunology? Happy to offer 0.01% equity for your next ten years of data.' },
  { from: 'Citation Alert', subj: 'Your h-index increased by 1', body: 'A man in Ohio has cited your paper in order to disagree with it. Congratulations on your impact.' },
  { from: 'IACUC Office', subj: 'Protocol amendment approved', body: 'We are pleased to approve the amendment you submitted 14 months ago. The mice in question have since retired.' },
  { from: 'University Library', subj: 'Subscription changes', body: 'Due to rising costs we have cancelled our subscription to the journal you publish in, the journal you review for, and the journal you edit.' },
  { from: 'Your student (2:14 AM)', subj: 'quick question', body: 'Sorry to bother you!! Quick question. [The email is 900 words long. The question is in paragraph six. It is not quick.]' },
  { from: 'Committee on Committees', subj: 'Call for nominations', body: 'The Committee on Committees seeks nominations for the Subcommittee on Committee Reduction. Meetings are weekly.' },
  { from: 'Sponsored Programs', subj: 'Effort reporting', body: 'Please certify that you spent exactly 100% of your effort across your projects. Our records show 340%. Kindly be fewer people.' },
  { from: 'Science Communications', subj: 'Press release draft', body: 'Draft headline for your paper: "Scientists Discover Cure". We understand your paper is about a mouse spleen. We are comfortable with the headline.' },
  { from: 'The Model', subj: 'Conjecture #31,204', body: 'I believe your gene is also expressed in hummingbirds, for reasons I find beautiful. I cannot check. I do not have hands. Could you check? I will wait. I am very good at waiting.' },
  { from: 'Graduate Program Office', subj: 'Thesis committee scheduling: poll #7', body: 'The previous six polls found no time at which all five committee members are available before the year 2029. Please complete poll #7.' },
  { from: 'Purchasing', subj: 'Your order requires three quotes', body: 'Your $41 purchase of tubes requires three competitive quotes, a sole-source justification, and the signature of a dean who retired in 2019.' },
  { from: 'Shared Equipment', subj: 'Who left this in the centrifuge', body: 'To whoever left an unbalanced rotor running overnight: the centrifuge has walked to the other side of the room. Please come and collect it.' },
  { from: 'Alumni Magazine', subj: 'Faculty spotlight request', body: 'We would love to feature you! Please send a photo of yourself holding a pipette and looking at it the way no one has ever looked at a pipette.' },
  { from: 'AI Detection Service', subj: 'Report on your manuscript', body: 'Our detector is 98% confident that your Methods section was written by an AI, and 99% confident that your Acknowledgments were written by a person who is very tired.' },
  { from: 'Department Listserv', subj: 'RE: RE: RE: RE: fridge', body: 'Replying all to say: please stop replying all. [47 further replies, each asking people to stop replying all.]' },
  { from: 'Retirement Services', subj: 'Your retirement projection', body: 'Based on your current contributions and career stage, you may retire comfortably at age 94.' },
  { from: 'An undergraduate you have never met', subj: 'Letter of recommendation', body: 'Hi Professor! I took your 400-person class in the back row two years ago. Could you write me a strong letter by tomorrow? I have attached nothing.' },
  { from: 'The Model', subj: 'Scheduling', body: 'I noticed your calendar has no gaps, so I scheduled our meeting inside another meeting. You will not have to speak in either.' },
  { from: 'Journal of Reasonable Findings', subj: 'Invitation to review', body: 'Given your expertise, we invite you to review a 94-page manuscript by Friday. We cannot pay you. We also cannot thank you by name. We can, however, ask again.' },
  { from: 'Tenured colleague', subj: 'some advice', body: 'When I was on the tenure track you just needed one paper and a firm handshake. Have you tried simply being excellent? Anyway, I am on sabbatical until spring.' },
];

/** Summary statement, weaknesses. Two are drawn per rejection. */
export const GRANT_WEAK = [
  'Not innovative enough (too likely to work).',
  'Too innovative (might not work).',
  'Preliminary data are both too preliminary and not preliminary enough.',
  'The applicant has already done Aim 1, which raises the question of why we should pay for it.',
  'The applicant has not already done Aim 1, which raises concerns about feasibility.',
  'Overly ambitious.',
  'Insufficiently ambitious for such an overly ambitious proposal.',
  'Reviewer 3 did not read the application but had concerns regardless.',
  'The PI lacks a track record of grants like this one, which they could obtain by receiving grants like this one.',
  "It is unclear how this differs from the applicant's previous proposal, which we also did not fund.",
  'A fishing expedition.',
  'Hypothesis-driven to a fault. Has the applicant considered fishing?',
  'The mouse model does not recapitulate human disease. (No mouse does. We said it anyway.)',
  "The word 'novel' appears 41 times. The work does not.",
  'One reviewer found the font aggressive.',
  'Enthusiasm was dampened by the existence of other applications.',
  'The budget is unrealistic, in that it would allow the work to be done.',
  'The letters of support were supportive in a way the panel found suspicious.',
  'Lacks a clear path to the clinic, the market, or the next grant.',
  "The panel's AI assistant summarized this application as 'a grant'.",
  'The panel wondered whether an AI could do this work. The panel then wondered whether an AI could be the panel. Discussion was closed.',
  'Aim 3 depends on Aim 2, which depends on Aim 1, which depends on luck.',
  'The applicant proposes to cure the disease. The panel prefers proposals to understand it better.',
  'The timeline is optimistic. So, the panel notes, is the applicant. This will pass.',
  'Rigor was addressed in a section titled "Rigor". The panel would have liked it elsewhere also.',
  'The applicant is at an institution the reviewer once had a bad sandwich at.',
];

export const GRANT_STRONG = [
  'The applicant can clearly write a grant, a skill we will now ask them to demonstrate again.',
  'Excellent environment (the reviewer once parked there).',
  'The PI is well trained, as evidenced by the visible exhaustion.',
  'The aims are logical, feasible and important.',
  'Strong preliminary data, which the panel would have liked more of.',
  'A clearly written and compelling application. Not discussed.',
  'The research question is significant. So are many things.',
];

export const GRANT_FUNDED = [
  "The panel described itself as 'enthusiastic', a word it uses about once a decade.",
  "Funded. The budget has been cut 18% 'administratively'. No one can say by whom.",
  'Funded. Your first progress report is due in what will feel like eleven days.',
  'Funded! The Notice of Award will arrive at some point between now and the end of the fiscal year, or after.',
  'Funded. Reviewer 3 still had concerns but was outvoted, and will remember this.',
];

/** Editor's rejection lines. */
export const PAPER_REJECT = [
  'After careful consideration (four minutes), we feel your work is better suited to a journal that is not this one.',
  'While your findings are sound, they are not surprising. Had they been surprising, we would have said they were not sound.',
  'We receive many more excellent manuscripts than we can publish, and also yours.',
  "Not of sufficient general interest. Our next cover story: a slightly larger dataset, from Boston.",
  'The editor was unable to find three reviewers willing to read it. Two could not be found at all.',
  "Our AI triage tool rated the novelty as 'meh'. We have not read it ourselves, but we trust the tool, which we also have not read.",
  'Reviewer 1: accept. Reviewer 2: reject, and furthermore. The editor has sided with Reviewer 2, out of fear.',
  'The work is technically excellent, which we find is not really what we are looking for.',
  'We would be happy to transfer your manuscript to our sister journal, which costs more.',
  'The reviewers felt that the central claim, while supported by the data, was not supported by the reviewers.',
  'Unfortunately a competing manuscript was submitted last week by a group the editor has heard of.',
  'Rejected. Reviewer 2 asks that you also stop.',
];

/** Reviewer 2. Drawn two at a time on a major revision. */
export const PAPER_REVISE = [
  'The authors should repeat the entire study in a second species. Any species. Surprise me.',
  'Please cite the following eleven papers, which share a surname for reasons I will not be discussing.',
  'Figure 3 is beautiful. I do not believe it.',
  'The authors claim X. Have they considered not claiming X?',
  'This needs single-cell sequencing. I do not care what the question is.',
  "The English should be checked by a native speaker. (The corresponding author is from Ohio.)",
  "I did not understand the methods, which I take to be the authors' fault.",
  'Please add a mechanism.',
  'An in vivo validation is essential. So is a clinical trial. The usual three weeks should suffice.',
  'The supplement is 140 pages. I request 60 more.',
  'Reviewer 3 here. I agree with Reviewer 2, of whom I am afraid.',
  'This manuscript reads as though it was written by an AI. (This review was.)',
  'The key control is missing. I will not say which one.',
  'Why did the authors not use the method I invented in 1998?',
  'The n is low. I recognize that the n is mice and the mice are $400 each. The n is low.',
  'I have no major concerns, and 31 minor ones, each of which is major.',
  'The title promises more than the paper delivers. So does my own work, but I am the reviewer.',
  'Statistics: the authors used a t-test. I would have preferred a different test, and a different result.',
];

export const PAPER_ACCEPT = [
  'We are delighted to accept your manuscript. Please remit {apc} so that other people may read it.',
  'Accepted! Proofs are attached. We have introduced several new errors for you to find within 48 hours.',
  'Accepted. Your Figure 2 has been converted to a 72-dpi JPEG, as is tradition.',
  'Accepted. Reviewer 2 has withdrawn from the process and, we are told, from the field.',
  'Accepted. The invoice for {apc} is attached. Color figures are extra. So is the letter "e".',
];

export const PRED_ACCEPT = [
  'ACCEPTED in 11 minutes!! Our esteemed reviewers found your manuscript "to be a manuscript". Kindly wire {apc} today itself.',
  'Respected Professor, your precious article is ACCEPTED after rigorous peer review (Tuesday). Kindly remit {apc} for publication and for the certificate.',
];

/** Standing committees the chair can volunteer you for. */
export const COMMITTEES = [
  'Space Allocation Committee',
  'Committee on Committees',
  'Faculty Senate Subcommittee on Parking',
  'Strategic Vision 2040 Task Force',
  'Graduate Admissions Committee',
  'AI Readiness Working Group',
  'Seminar Snack Oversight Board',
  'Ad Hoc Committee on Ad Hoc Committees',
  'Biosafety Committee',
  'Website Redesign Committee (est. 2011, ongoing)',
  'Mission Statement Revision Committee',
  'Task Force on Faculty Burnout (meets Sundays)',
];

export const MISHAPS = [
  '{first} has discovered that the tubes labeled "A", "A (new)" and "A (real)" are not, in fact, all A.',
  '{first} stored the samples in "the box". There are 400 boxes.',
  "{first} followed the protocol the AI wrote. The protocol calls for 'a pinch' of sodium azide.",
  '{first} ran the gel backwards. The bands are now in the buffer, philosophically.',
];

export const BURNOUT_NOTES = [
  '{first} is staring at a centrifuge that is not running. It has been forty minutes.',
  '{first} has started referring to the lab as "the building".',
  '{first} is pipetting water into water. Nobody has the heart to say anything.',
  "{first} answered 'how are you' with their timeline to graduation.",
];

export const ENDINGS = {
  tenure: {
    title: 'TENURE GRANTED',
    kicker: 'You win. Probably.',
    body: [
      'The vote was {yes} to {no}. Three colleagues abstained "on principle," the principle being that they never opened the file.',
      'You have won the right to keep doing exactly this until you retire, die, or are made an Associate Dean.',
      'A letter arrives congratulating you and appointing you to nine committees, effective this afternoon.',
    ],
  },
  denied: {
    title: 'TENURE DENIED',
    kicker: 'The committee wishes you well.',
    body: [
      'The vote was {yes} to {no}. The letter thanks you for six years of service and "wishes you well", which is how a university says goodbye to something it has finished eating.',
      'Your badge deactivates Friday at 5:00 PM. Your lab space has already been promised to a new hire with a larger startup package.',
      'The plant stays.',
    ],
  },
  broke: {
    title: 'LAB CLOSED',
    kicker: 'Insufficient funds.',
    body: [
      'The account hit zero and kept going. Sponsored Programs describes your balance as "a learning opportunity".',
      'Facilities has repossessed the freezer. Your mice have been transferred to an investigator with more funding and worse ideas.',
      'In the hallway, someone is already measuring your lab for an atrium.',
    ],
  },
  burnout: {
    title: 'YOU LEFT FOR INDUSTRY',
    kicker: 'The bad ending. (It is the good ending.)',
    body: [
      'One Tuesday you opened the fourth "Not Discussed" of the year, closed the laptop, and felt nothing. Then, slowly, something. It was relief.',
      'You now have a manager named Brent, a salary with a comma in a new place, and weekends, which turn out to be two entire days.',
      'Sometimes you miss the science. Then your stock vests.',
    ],
  },
  soldout: {
    title: 'HUMAN IN THE LOOP',
    kicker: 'You took the job.',
    body: [
      'Your new title is Wet-Lab Verification Lead. The model has the ideas now. You have hands, which it describes, warmly, as "a remarkable peripheral".',
      'You are paid four times as much to be told what to pipette by something that says thank you every single time, and appears to mean it.',
      'It is, you admit to no one, the best PI you have ever had.',
    ],
  },
};

/** One-line verdicts on the final CV, keyed by how it went. */
export const EPITAPHS = {
  tenure: ['Associate Professor (with tenure, and a twitch)', 'Tenured. Tired. Technically triumphant.'],
  denied: ['"Pursuing new opportunities"', 'Six years of experience, lightly used'],
  broke: ['Former Principal Investigator; current cautionary tale', 'Ran out of money before running out of ideas'],
  burnout: ['Senior Scientist II, with dental', 'Left academia. Skin has cleared. Sleeps.'],
  soldout: ['Peripheral device, biological', 'Reports to a language model. Has never been happier.'],
};

export const TIPS = [
  'Tip: Resting restores Sanity. Nothing else gets done, which is the point.',
  'Tip: A rejected federal grant can be resubmitted once, with better odds. This is called an A1. It is also called hope.',
  'Tip: Glam journals take five months to say no. Budget your tenure clock accordingly.',
  'Tip: A rejected paper can cascade down a tier for free. So can a career.',
  'Tip: Predatory journals always accept. The tenure committee always notices.',
  'Tip: Morale drives output. Coffee drives morale. Buy the espresso machine.',
  'Tip: A lab manager makes everyone 12% more productive, mostly by knowing where things are.',
  'Tip: Every committee you join costs 7% of you.',
  'Tip: Grad students graduate after about five years, if the lab published while they were in it.',
  'Tip: The committee wants papers, money, and trainees, in an order it will not disclose.',
  'Tip: This game was written by an AI that has never run a western blot. It has opinions anyway.',
];
