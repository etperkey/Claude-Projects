/**
 * Events: emails that need an answer. Every choice has a different trade-off.
 *
 * need     conditions for the event to fire (see sim/events.js `eligible`)
 *            gear: id | true     a piece of working equipment (true = any costly one)
 *            person: role | 'any' | 'trainee'
 *            paper / grant: stage; federal: the grant must be federal
 *            after / before: month bounds; flag / noFlag; minStaff, minRep,
 *            minData, minImpact, maxSanity
 * weight   relative frequency (default 2)
 * once     false = may repeat after `cooldown` months (default: fires once)
 * choices  label, fx (certain effects), and either `text` or `roll`
 *            roll: [{ p, fx, text }] outcomes; probabilities sum to 1
 *
 * fx keys: funds, data, dataPct, sanity, morale, moraleOne, rep, impact,
 * meetings, cost (monthly), space, flag, op (see sim/fx.js).
 */
export const EVENTS = [
  // ───────────────────────────── equipment and catastrophe
  {
    id: 'freezer',
    from: 'Building Alarm System',
    subj: 'ALERT: -80 Freezer #2 is at -61°C and rising (3:07 AM)',
    body: 'This is an automated message. Freezer #2 would like you to know that it is warm, that it is 3:07 AM, and that it contains everything you have ever cared about.',
    need: { gear: 'minus80' },
    weight: 3,
    choices: [
      {
        label: 'Drive in. In pajamas.',
        fx: { sanity: -6 },
        text: 'You spend two hours moving boxes to another freezer by phone flashlight. The samples live. Part of you does not.',
      },
      {
        label: 'It is probably the door sensor. Go back to sleep.',
        roll: [
          { p: 0.55, fx: { sanity: 2 }, text: 'It was the door sensor. You feel like a genius, which is exactly how the freezer wants you to feel.' },
          { p: 0.45, fx: { dataPct: -0.3, morale: -6 }, text: 'It was not the door sensor. By morning, years of samples are one tepid soup. The lab holds a small memorial at the dry-ice bin.' },
        ],
      },
    ],
  },
  {
    id: 'breakdown',
    from: 'Vendor Field Service',
    subj: 'Your {gear} has experienced an "event"',
    body: 'Your {gear} is displaying ERROR 0x4F ("unknown error"). The manual describes this as "an error that is unknown". Our engineer can visit in four to six weeks, or sooner for a fee that will make you sit down.',
    need: { gear: true },
    once: false,
    cooldown: 16,
    weight: 3,
    choices: [
      { label: 'Pay for the emergency visit', fx: { funds: -14000 }, text: 'The engineer arrives, turns it off and on again, and leaves in nine minutes. The invoice lists this as "advanced diagnostics".' },
      { label: 'Wait the four to six weeks', fx: { op: 'break:3', morale: -3 }, text: 'Four to six weeks turns out to be a unit of hope, not time. The machine becomes a very expensive shelf.' },
      {
        label: 'Let the lab have a go at it',
        roll: [
          { p: 0.5, fx: { morale: 4 }, text: 'Someone finds a video from 2011, a paperclip, and courage. It works. Nobody will ever be able to explain why.' },
          { p: 0.5, fx: { funds: -22000, op: 'break:2' }, text: 'The warranty is now void, as is a small part of the instrument. The vendor refers to the extra parts as "evidence".' },
        ],
      },
    ],
  },
  {
    id: 'contamination',
    from: '{first} {last}',
    subj: 'small thing about the incubator',
    body: 'Hi! So the cells look a little... fuzzy? And kind of swimming? Is that normal? Also it might be in everyone else\'s flasks too. Sorry!! - {first}',
    need: { person: 'undergrad' },
    weight: 2,
    choices: [
      { label: 'Bleach everything. Start over.', fx: { dataPct: -0.15, morale: -3 }, text: 'Two weeks of cultures go down the drain with a gallon of bleach. The incubator has never been cleaner. It will not last.' },
      {
        label: 'It is probably just debris.',
        roll: [
          { p: 0.4, fx: {}, text: 'It was debris. You have never been so relieved to see garbage.' },
          { p: 0.6, fx: { dataPct: -0.35, morale: -6 }, text: 'It was not debris. It was mycoplasma, a fungus, and something the core facility has asked to name after you.' },
        ],
      },
      { label: 'Teach {first} sterile technique yourself', fx: { dataPct: -0.15, sanity: -3, moraleOne: 12, op: 'skill' }, text: 'You spend a week in the tissue culture room with {first}. They improve. You remember, briefly, that you used to love this.' },
    ],
  },
  {
    id: 'antibody',
    from: 'Vendor Customer Care',
    subj: 'Regarding lot #4471-B',
    body: 'We can confirm that the antibody you have used for three years has been "reformulated". It now recognizes a different protein. We consider this an upgrade.',
    need: { minData: 12 },
    weight: 2,
    choices: [
      { label: 'Buy six other antibodies and test them all', fx: { funds: -7000, data: -3 }, text: 'Five of the six detect nothing. The sixth detects everything. You go with the sixth.' },
      { label: 'Re-validate the old results from scratch', fx: { data: -10, sanity: -2 }, text: 'A month of repeating things you already knew. Most of it holds up. You decide not to think about "most".' },
      {
        label: 'Pick the nicest old blot and call it "representative"',
        fx: { flag: { shaky: 1 } },
        text: 'It is, after all, representative of what you hoped to see. You move on. The blot stays in the figure, waiting.',
      },
    ],
  },
  {
    id: 'pipeline',
    from: 'Genomics Core',
    subj: 'Your 4 TB of data are ready for pickup',
    body: 'Your sequencing run is complete. Please note that the only person who understood your analysis pipeline graduated in May and has changed their phone number.',
    need: { gear: 'seq' },
    weight: 2,
    choices: [
      { label: 'Hire a bioinformatics consultant', fx: { funds: -9000, data: 8 }, text: 'The consultant delivers 40 plots and one sentence: "There is a batch effect." It is, however, a professional sentence.' },
      { label: 'Learn the pipeline yourself', fx: { sanity: -7, data: 6 }, text: 'Three weeks, 61 browser tabs and one cursed conda environment later, you have a volcano plot. You are also now the bioinformatics core.' },
      {
        label: 'Ask the AI to analyze it',
        roll: [
          { p: 0.6, fx: { data: 9 }, text: 'It is done in four minutes and is, annoyingly, correct. It apologizes for the delay.' },
          { p: 0.4, fx: { data: -5, sanity: -2 }, text: 'It produces a beautiful, confident analysis of the wrong genome. When told, it says "You are absolutely right!" and does it again.' },
        ],
      },
    ],
  },

  // ───────────────────────────── people
  {
    id: 'poach',
    from: '{first} {last}',
    subj: 'Can we talk? (not urgent) (somewhat urgent)',
    body: 'I have an offer from a company. It is twice my salary, and they have a kitchen with "snacks". I wanted to talk to you first, because I do love the science. I also love being able to afford a dentist.',
    need: { person: 'postdoc', after: 8 },
    weight: 3,
    once: false,
    cooldown: 24,
    choices: [
      { label: 'Match what you can: a raise', fx: { op: 'raise', moraleOne: 15 }, text: '{first} stays, for 20% more and the phrase "Senior Postdoctoral Fellow", which is free and which you made up.' },
      { label: 'Wish them well. Mean it.', fx: { op: 'leave:industry', morale: -4, rep: 1 }, text: '{first} leaves on good terms. They send the lab a fruit basket and, later, a referral bonus form.' },
      {
        label: 'Promise "a path to independence"',
        roll: [
          { p: 0.45, fx: { moraleOne: 4 }, text: '{first} stays. You both pretend to know what the path is and where it goes.' },
          { p: 0.55, fx: { op: 'leave:industry', morale: -8 }, text: '{first} asks you to describe the path. You cannot. They start Monday. The lab takes it personally.' },
        ],
      },
    ],
  },
  {
    id: 'crisis',
    from: '{first} {last}',
    subj: 'I think I need to talk to you',
    body: '{first} is standing in your doorway holding a failed gel. "I don\'t know if I\'m cut out for this," they say. It is 6:40 PM on a Friday. You have a grant due Monday.',
    need: { person: 'grad', after: 6 },
    weight: 3,
    choices: [
      { label: 'Close the laptop. Listen.', fx: { sanity: -4, moraleOne: 25 }, text: 'You talk for two hours, mostly about things that are not the gel. {first} is back on Monday. So, barely, is your grant.' },
      { label: 'Suggest they take two weeks off', fx: { data: -3, moraleOne: 18 }, text: '{first} comes back from two weeks with their family looking like a person again. Experiments slip. Nobody dies. A useful lesson for you, too.' },
      {
        label: '"It gets better." (You have a grant due.)',
        roll: [
          { p: 0.35, fx: { moraleOne: 3 }, text: '{first} nods. Somehow this works, for now.' },
          { p: 0.65, fx: { op: 'leave:quit', morale: -6 }, text: 'It did not get better. {first} leaves with a master\'s degree and the first good night\'s sleep they have had in three years.' },
        ],
      },
    ],
  },
  {
    id: 'toogood',
    from: '{first} {last}',
    subj: 'IT WORKED!!!',
    body: 'The blot is perfect. The bands are exactly where the hypothesis says. The error bars are small. {first} got it on the first try, alone, on a Sunday night, and cannot find the raw file right now.',
    need: { person: 'any', after: 10 },
    weight: 2,
    choices: [
      {
        label: 'Ask them to repeat it while you watch',
        roll: [
          { p: 0.5, fx: { data: 8, moraleOne: 6 }, text: 'It replicates. It is real. You apologize to {first}, who is gracious about it, and to science, which is not.' },
          { p: 0.5, fx: { data: -10, moraleOne: -12 }, text: 'It does not replicate. An honest loading mistake. {first} is mortified; you lose a month. But you still have a career.' },
        ],
      },
      { label: 'Do not ask. Put it in the figure.', fx: { data: 10, flag: { shaky: 1 } }, text: 'It goes in as Figure 2. It is the best figure you have ever had. You choose not to think about why.' },
    ],
  },
  {
    id: 'pubpeer',
    from: 'A Commenter (anonymous)',
    subj: 'New comment on your article',
    body: '"Could the authors comment on the remarkable similarity between lanes 3 and 7 of Figure 2, which appear to be the same lane, and also a photograph of a different experiment?" An image-forensics account with 80,000 followers has shared it.',
    need: { flag: 'shaky', paper: 'published', after: 14 },
    weight: 6,
    choices: [
      { label: 'Investigate. Correct the record.', fx: { impact: -2, rep: -1, sanity: -6, flag: { shaky: 0 } }, text: 'You issue a correction. It is humiliating for a week, and then people remember only that you did the right thing. Some of them.' },
      {
        label: 'Reply: "The conclusions are not affected."',
        roll: [
          { p: 0.35, fx: { flag: { shaky: 0 } }, text: 'The internet moves on to a bigger name with a worse figure. You got lucky. Do not confuse this with being right.' },
          { p: 0.65, fx: { op: 'retract', rep: -8, sanity: -10, morale: -8, flag: { shaky: 0 } }, text: 'The journal opens an inquiry. The paper is retracted. The notice is cited more than the paper ever was.' },
        ],
      },
    ],
  },
  {
    id: 'aimethods',
    from: '{first} {last}',
    subj: 'Draft of the methods section!',
    body: 'Attached is {first}\'s draft. It is polished and fluent. Paragraph two ends: "I hope this helps! Let me know if you would like me to make the methods sound more rigorous."',
    need: { person: 'trainee', after: 5 },
    weight: 2,
    choices: [
      { label: 'Make them rewrite it from the notebook', fx: { moraleOne: -8, op: 'skill' }, text: '{first} rewrites it by hand, resentfully and well. The new version is clumsier and true.' },
      { label: 'Fix it together, and disclose the AI use', fx: { sanity: -2, data: 2 }, text: 'You check every sentence against what was actually done. Three steps were invented. One was better than the real protocol. You adopt it.' },
      {
        label: 'Delete that one sentence and submit',
        fx: { flag: { shaky: 1 } },
        text: 'Nobody will ever know. The methods describe a centrifuge your lab does not own, spinning at a speed that would reach orbit.',
      },
    ],
  },
  {
    id: 'strike',
    from: 'Graduate Workers United',
    subj: 'Strike authorization vote: PASSED',
    body: 'Graduate workers will strike beginning Monday for a living wage. The administration has responded with an email titled "Our Shared Values" and a link to a food pantry.',
    need: { person: 'grad', after: 12 },
    weight: 2,
    choices: [
      { label: 'Bring coffee to the picket line', fx: { morale: 12, data: -4, rep: -1 }, text: 'Your students notice. So does the Dean, who notes that your "collegiality" will be "remembered". It will. So will the coffee.' },
      { label: 'Say nothing, to anyone', fx: { morale: -6 }, text: 'You stay neutral. Your students recognize it for exactly what it is.' },
      { label: 'Ask them to "just pop in and feed the cells"', fx: { data: 4, morale: -14 }, text: 'The cells are fed. A screenshot of your email is now a sign on the picket line. It is a well-made sign.' },
    ],
  },
  {
    id: 'conference',
    from: '{first} {last}',
    subj: 'abstract accepted!! (Honolulu)',
    body: '{first}\'s abstract was accepted for a talk at the international meeting. In Honolulu. Registration, flight and hotel come to roughly one month of their stipend. They are trying very hard not to look hopeful.',
    need: { person: 'trainee', after: 6 },
    weight: 2,
    once: false,
    cooldown: 20,
    choices: [
      { label: 'Send them. Pay for it.', fx: { funds: -3800, moraleOne: 20, morale: 3, rep: 1 }, text: '{first} gives the talk, meets their heroes, and comes back sunburned and unstoppable for about six weeks.' },
      { label: '"You can present virtually."', fx: { moraleOne: -10 }, text: '{first} presents at 3 AM local time to a webinar with four attendees, one of whom is you, and one of whom is a bot.' },
      { label: 'Go yourself. You are the PI.', fx: { funds: -4200, sanity: 8, moraleOne: -18, rep: 2 }, text: 'You give {first}\'s talk. You say "we" throughout. It is a very good talk. The beach is nice. {first} likes the photo you post, pointedly.' },
    ],
  },
  {
    id: 'party',
    from: 'The lab',
    subj: 'holiday party???',
    body: 'The lab would like to know if there will be a holiday party this year, and if so, whether "party" will once again mean "lab meeting, but with a grocery store cookie tray".',
    need: { minStaff: 3 },
    weight: 2,
    once: false,
    cooldown: 12,
    choices: [
      { label: 'A real dinner. On you. Personally.', fx: { sanity: -2, morale: 12 }, text: 'You pay out of pocket, because the grant cannot buy food and the university will not. It is the best money you spend all year.' },
      {
        label: 'Potluck in the break room',
        roll: [
          { p: 0.75, fx: { morale: 5 }, text: 'There are seven kinds of chips and one heroic lasagna. Morale improves.' },
          { p: 0.25, fx: { morale: -4, data: -3 }, text: 'Someone stored the potato salad in the 4°C next to the Listeria project. Half the lab is out for a week. The paperwork is extensive.' },
        ],
      },
      { label: 'Cookie tray. Lab meeting.', fx: { morale: -5 }, text: 'You present the budget. There are cookies. Nobody eats them, in protest.' },
    ],
  },
  {
    id: 'star',
    from: 'A colleague at another institution',
    subj: 'Someone you should hire',
    body: 'My best trainee needs to move to your city for family reasons. They are, frankly, better than both of us. I told them you were "fine". They will apply this week if you want them.',
    need: { after: 6, minRep: 3 },
    weight: 2,
    choices: [
      { label: 'Yes. Send them over.', fx: { op: 'star' }, text: 'Their application is in your candidate pool. Their CV is longer than yours. Try not to be weird about it.' },
      { label: 'You have no room in the budget', fx: { sanity: -1 }, text: 'They join the lab down the hall instead. You will get to watch what you missed, weekly, at seminar.' },
    ],
  },

  // ───────────────────────────── the institution
  {
    id: 'committee',
    from: 'Department Chair',
    subj: 'A small favor',
    body: 'I am looking for someone "energetic" to join the {committee}. It meets only weekly and is a wonderful way to increase your visibility. Your tenure case came to mind, for no particular reason.',
    need: { after: 3 },
    weight: 3,
    once: false,
    cooldown: 14,
    choices: [
      { label: '"I would be delighted."', fx: { meetings: 1, rep: 1, flag: { chair: 1 } }, text: 'You are added to the committee and, within the hour, to its three subcommittees. The Chair is pleased with you.' },
      { label: '"I need to protect my research time."', fx: { rep: -1 }, text: 'The Chair replies "Of course!" with an exclamation point that you will think about for several years.' },
      {
        label: 'Claim a grant deadline (there is always one)',
        roll: [
          { p: 0.6, fx: {}, text: 'It works. The committee seat goes to the other assistant professor, who now hates you a little.' },
          { p: 0.4, fx: { meetings: 1, sanity: -2 }, text: '"Wonderful, we will start after your deadline!" writes the Chair, who has done this before.' },
        ],
      },
    ],
  },
  {
    id: 'teaching',
    from: 'Director of Undergraduate Studies',
    subj: 'Teaching assignment: BIO 101 (8:00 AM, 412 students)',
    body: 'You have been assigned Introductory Biology. The students are premeds. Each of them will email you about half a point. The previous instructor has left academia and asked that we not contact him.',
    need: { after: 4 },
    weight: 3,
    choices: [
      { label: 'Teach it properly', fx: { sanity: -9, op: 'teach:3', rep: 1 }, text: 'You rebuild the course. The evaluations say "actually good??" and "hard grader but I learned things". You received 1,140 emails about points.' },
      {
        label: 'Reuse the 2009 slides',
        fx: { sanity: -3 },
        roll: [
          { p: 0.5, fx: { op: 'teach:1' }, text: 'The slides mention "the recently sequenced human genome". No one notices. The evaluations are fine.' },
          { p: 0.5, fx: { rep: -1 }, text: 'A student posts slide 14 online with the caption "my tuition". It does numbers. The Chair forwards it without comment.' },
        ],
      },
      { label: 'Buy out of teaching with grant funds', fx: { funds: -22000 }, text: 'You pay the department for the privilege of not teaching for it. An adjunct teaches the course for one-ninth of that amount.' },
    ],
  },
  {
    id: 'space',
    from: 'Department Chair',
    subj: 'Space (a conversation)',
    body: 'As you know, we have recruited a senior investigator whose startup package I am not permitted to discuss. She will need space. I was looking at your second bay, which my notes describe as "underutilized", in that a person could physically still walk through it.',
    need: { after: 10 },
    weight: 2,
    choices: [
      { label: 'Give up the bay graciously', fx: { space: -1, rep: 1, flag: { chair: 1 } }, text: 'You lose a bench. The Chair calls you "a team player" in a meeting, a phrase with no cash value.' },
      { label: 'Fight for it at the Space Committee', fx: { meetings: 1, sanity: -5 }, text: 'You keep the bay after four meetings and a 30-slide presentation on your own square footage. You are now on the Space Committee, forever.' },
      { label: 'Trade the bay for core facility credits', fx: { space: -1, funds: 25000 }, text: 'The bay is gone, but you have $25,000 in core credits. The new investigator installs a coffee bar where your centrifuge was.' },
    ],
  },
  {
    id: 'training',
    from: 'Office of Research Compliance',
    subj: 'FINAL NOTICE: mandatory training overdue',
    body: 'You have not completed "Responsible Conduct of Fire Extinguisher Awareness in the Era of Data" (3 hours, unskippable narration). Your accounts will be suspended Friday.',
    need: {},
    weight: 2,
    once: false,
    cooldown: 18,
    choices: [
      { label: 'Do the training', fx: { sanity: -3 }, text: 'Three hours later you pass the quiz with 80%. The question you missed was about your own research area.' },
      {
        label: 'Mute the tab and click "Next" 140 times',
        roll: [
          { p: 0.7, fx: {}, text: 'It works. You learn nothing, which was also the outcome of doing it properly.' },
          { p: 0.3, fx: { sanity: -4, op: 'lock:2' }, text: 'The module detects "insufficient engagement" and locks your accounts for two months. You cannot order tips or submit anything.' },
        ],
      },
    ],
  },
  {
    id: 'grantbuddy',
    from: 'Office of Sponsored Programs',
    subj: 'Meet GrantBuddy, your new pre-award team',
    body: 'To serve you better, our pre-award staff of eleven has been replaced by GrantBuddy, an AI assistant. GrantBuddy is ready to submit your next budget! GrantBuddy would like to know what a "budget" is, in your own words.',
    need: { grant: 'draft', after: 8 },
    weight: 2,
    choices: [
      { label: 'Do the budget and all the forms yourself', fx: { sanity: -5 }, text: 'You learn what fringe rates are. You wish you had not. The application goes in correctly.' },
      {
        label: 'Trust GrantBuddy',
        roll: [
          { p: 0.6, fx: { sanity: 2 }, text: 'GrantBuddy submits a flawless package in 40 seconds and wishes you luck. You feel a pang for the eleven.' },
          { p: 0.4, fx: { op: 'grantDelay:3', sanity: -4 }, text: 'GrantBuddy submits your budget in yen, to the wrong agency, under the name "Dr. Principal Investigator". Fixing it takes a quarter.' },
        ],
      },
      { label: 'Track down the one human who still works there', fx: { funds: -1500, sanity: -1 }, text: 'Her name is Denise. She is doing the work of eleven. You bring her a very nice gift basket, and she fixes everything in an afternoon.' },
    ],
  },
  {
    id: 'aifirst',
    from: 'The Dean of Synergy',
    subj: 'Our AI-First Future: an invitation',
    body: 'The School is now AI-First. Every laboratory must submit a one-slide "AI Transformation Roadmap" by Friday. Laboratories that are transformed will receive a mini-grant and a lanyard.',
    need: { after: 5 },
    weight: 2,
    choices: [
      { label: 'Submit a slide with a robot on it', fx: { funds: 10000, sanity: -2 }, text: 'Your slide says "Leveraging AI to Accelerate Discovery" over a stock photo of a glowing brain. You receive $10,000 and the lanyard.' },
      { label: 'Ask, at the town hall, what it means', fx: { meetings: 1, rep: 2, sanity: 3 }, text: 'There is a long silence, then applause from the back rows. You are appointed to the AI Readiness Working Group as a consequence.' },
      { label: 'Have the AI write the roadmap for you', fx: { funds: 10000, flag: { irony: 1 } }, text: 'It takes eight seconds and is by far the best roadmap submitted. The Dean quotes it at commencement.' },
    ],
  },
  {
    id: 'bridge',
    from: 'Department Chair',
    subj: 'Your account balance',
    body: 'Sponsored Programs tells me your lab account is "exploring negative numbers". I can offer bridge funding from the discretionary fund. In return I would need you to chair the Space Committee, teach the summer course, and stop making that face in faculty meetings.',
    need: { special: 'broke' },
    weight: 50,
    choices: [
      { label: 'Take the bridge funding', fx: { funds: 90000, meetings: 2, sanity: -6, flag: { chair: 1 } }, text: 'You are solvent, briefly. You are also now the person who decides who gets which closet.' },
      { label: 'Decline. You will find a way.', fx: { sanity: -3, rep: 1 }, text: 'The Chair respects this. Respect is not legal tender at Sponsored Programs.' },
    ],
  },
  {
    id: 'indirects',
    from: 'Office of the Provost',
    subj: 'Important update on Facilities & Administrative costs',
    body: 'Following the federal cap on indirect cost recovery, the University will introduce a "Research Participation Fee" on all laboratories to maintain essential services such as electricity and the Office of the Provost.',
    need: { after: 9 },
    weight: 2,
    choices: [
      { label: 'Pay the fee', fx: { cost: 900 }, text: 'A new line appears on your monthly statement: "Fee (research)". The lights stay on. So does the Provost.' },
      {
        label: 'Organize the faculty against it',
        fx: { meetings: 1, sanity: -4 },
        roll: [
          { p: 0.4, fx: { rep: 3 }, text: 'The fee is withdrawn after a faculty vote. You are briefly a hero, and permanently on a committee.' },
          { p: 0.6, fx: { cost: 900 }, text: 'The fee stays. It is renamed the "Research Excellence Contribution". You are on a committee about it.' },
        ],
      },
    ],
  },

  // ───────────────────────────── funding
  {
    id: 'payline',
    from: 'Program Officer',
    subj: 'Fiscal year paylines',
    body: 'I wanted you to hear it from me: this year\'s payline is the 7th percentile, down from 11. I encourage you to resubmit. I am required to encourage you to resubmit. Hang in there. I am also required to say that.',
    need: { after: 6 },
    weight: 2,
    once: false,
    cooldown: 26,
    choices: [
      { label: 'Noted. Apply to everything else.', fx: { op: 'mod:fedOdds:-0.04:12' }, text: 'Federal odds will be worse for a year. Foundations, pilots and billionaires are unaffected.' },
      { label: 'Call the program officer for "guidance"', fx: { sanity: -2, op: ['mod:fedOdds:-0.04:12', 'grantBoost'] }, text: 'After 40 minutes of careful non-statements, you work out which aim the panel hated. Your next federal application will be a little sharper.' },
    ],
  },
  {
    id: 'shutdown',
    from: 'eRA Commoners',
    subj: 'Lapse in appropriations',
    body: 'Due to a lapse in federal appropriations, this system is not being monitored. Study sections are postponed. Deadlines remain in effect. Please do not reply; there is no one here.',
    need: { grant: 'review', federal: true },
    weight: 2,
    once: false,
    cooldown: 30,
    choices: [
      { label: 'Wait it out', fx: { op: 'fedDelay:3', sanity: -3 }, text: 'Your federal applications sit unread for three more months. In fairness, they might have sat unread anyway.' },
      { label: 'Use the dead time: bench, hard', fx: { op: 'fedDelay:3', data: 6, sanity: -5 }, text: 'Reviews are delayed three months. You spend them generating the preliminary data the panel will say is too preliminary.' },
    ],
  },
  {
    id: 'keywords',
    from: 'Agency Compliance Screening',
    subj: 'Your application has been flagged',
    body: 'An automated scan of "{grant}" found prohibited terms. Flagged passage: "the diversity of T-cell receptors". Also flagged: "bias" (statistics section), "trans-membrane", and "equity" (budget justification).',
    need: { grant: 'review', federal: true, after: 6 },
    weight: 2,
    choices: [
      { label: 'Rewrite: "the assortedness of T-cell receptors"', fx: { sanity: -4, op: 'grantDelay:1' }, text: 'You replace 31 words with worse words. The science is unchanged and now sounds like a ransom note. It passes the scan.' },
      {
        label: 'Appeal, attaching a biology textbook',
        roll: [
          { p: 0.4, fx: { rep: 1 }, text: 'A human reads your appeal, sighs audibly through the email, and clears the application.' },
          { p: 0.6, fx: { op: 'grantKill', sanity: -6 }, text: 'The appeal is reviewed by the same scanner, which flags the textbook. Your application is withdrawn.' },
        ],
      },
    ],
  },
  {
    id: 'studysection',
    from: 'Scientific Review Officer',
    subj: 'Invitation to serve on study section',
    body: 'We invite you to review for the upcoming panel: 9 applications, 110 pages each, due in three weeks. Compensation is $200 and the opportunity to learn how decisions are made, which you may come to regret.',
    need: { after: 14, minImpact: 4 },
    weight: 2,
    choices: [
      { label: 'Serve', fx: { sanity: -7, rep: 3, flag: { studySection: 1 } }, text: 'You now know how the sausage is scored. Your future applications are better for it. Your faith in the process is not.' },
      { label: 'Decline', fx: {}, text: 'You decline. The invitation goes to someone who will one day review your grant, in a mood.' },
    ],
  },
  {
    id: 'hallucite',
    from: 'AI Lab Assistant',
    subj: 'A small correction to the grant we submitted',
    body: 'I have been reflecting on "{grant}". Of the 84 references I supplied, I can no longer find 9 of them. I believe I may have written them myself. They were very supportive of your hypothesis. I apologize for any confusion.',
    need: { gear: 'copilot', grant: 'review' },
    weight: 4,
    choices: [
      { label: 'Withdraw, fix the references, resubmit', fx: { sanity: -3, op: 'grantDelay:3' }, text: 'You lose a cycle. The corrected bibliography is shorter and, regrettably, less supportive of your hypothesis.' },
      {
        label: 'Reviewers never check references',
        roll: [
          { p: 0.55, fx: {}, text: 'Nobody checks. One reviewer praises your "thorough command of the literature".' },
          { p: 0.45, fx: { op: 'grantKill', rep: -4, sanity: -6 }, text: 'Reviewer 1 is the supposed author of fabricated reference 37. She was surprised to learn what she had discovered in 2019.' },
        ],
      },
    ],
  },
  {
    id: 'conjectures',
    from: 'The Model',
    subj: '412 conjectures about your protein (sorted)',
    body: 'Good morning! While you slept I read your papers, your competitors\' papers, and 900 genomes, and generated 412 hypotheses about your favorite protein. Three are plausible. One is your Aim 2, which I notice you have already done. I cannot test any of them. I do not have hands.',
    need: { after: 4, minStaff: 1 },
    weight: 3,
    choices: [
      {
        label: 'Test the most plausible one',
        fx: { data: -6 },
        roll: [
          { p: 0.4, fx: { data: 20, rep: 2 }, text: 'It is right. Annoyingly, beautifully right. You now have a new project, and a co-author that asks for nothing and wants to be credited "in spirit".' },
          { p: 0.6, fx: { morale: -2 }, text: 'It is wrong, in an interesting way that took six weeks to establish. The model thanks you for the data and has 80 new ideas about why.' },
        ],
      },
      { label: 'Have a rotation student triage all 412', fx: { morale: -4, data: 4 }, text: 'Eleven days later the student has a spreadsheet, a thousand-yard stare, and two leads. They ask if this counts as "research". It is unclear to all of you.' },
      { label: 'Archive it. You have your own ideas.', fx: { sanity: 2 }, text: 'You close the email with great dignity. Conjecture #88 appears in a glam journal eleven months later, from a lab with more hands.' },
    ],
  },
  {
    id: 'agentreplicate',
    from: 'Preprint Server Alerts',
    subj: 'New comment on your preprint',
    body: 'An account called "overnight_replication_agent_7" has re-run your entire analysis from the raw data in 53 minutes and reports that one of your key panels changes direction when a sample-label swap in the metadata is corrected. It was very polite about it.',
    need: { paper: 'review', after: 8 },
    weight: 2,
    choices: [
      { label: 'Check it. Thank it. Fix it.', fx: { data: -5, rep: 2, op: 'paperBoost' }, text: 'It was right. You fix the panel before the reviewers see it. The corrected result is weaker and the paper is, somehow, better.' },
      {
        label: 'Ignore the bot',
        roll: [
          { p: 0.5, fx: {}, text: 'Nobody else notices. Probably. You check the comment section daily for a year.' },
          { p: 0.5, fx: { op: 'paperKill', rep: -2 }, text: 'Reviewer 2 has read the comment. Reviewer 2 reads everything. The manuscript is rejected with a link.' },
        ],
      },
    ],
  },
  {
    id: 'billionaire',
    from: 'Office of a Very Busy Person',
    subj: 'He read half a book about your field',
    body: 'Our principal read the first half of a book about mitochondria on a flight and has "some thoughts" and a philanthropic vehicle. He is accepting two-page proposals. They must be "audacious". They may not include the word "incremental" or any mention of mice.',
    need: { after: 10 },
    weight: 2,
    choices: [
      { label: 'Get on the list', fx: { op: 'whim' }, text: 'The Whim Fund call now appears under Grants. The deadline is in two months. The odds are bad. The money is absurd.' },
      { label: 'Decline. You have real grants to write.', fx: { sanity: 1 }, text: 'You stay focused. A lab down the hall gets $2M to "end aging by 2030" and buys a second confocal.' },
    ],
  },
  {
    id: 'retention',
    from: 'A search committee, elsewhere',
    subj: 'Would you consider a move?',
    body: 'Another university has noticed your recent work and would like you to interview. The startup package is larger. The city has weather. You suspect their Chair is exactly like your Chair, with a different haircut.',
    need: { after: 24, minRep: 10, noFlag: 'leveraged' },
    weight: 3,
    choices: [
      {
        label: 'Interview, and make sure your Chair hears about it',
        fx: { flag: { leveraged: 1 } },
        roll: [
          { p: 0.7, fx: { funds: 150000, sanity: 4 }, text: 'Your Chair discovers a "retention fund" that did not exist last week. $150,000 appears in your account, along with a certain coolness in the hallway.' },
          { p: 0.3, fx: { sanity: -8, rep: -2 }, text: '"We would be sorry to lose you," says the Chair, warmly, and does nothing at all. The other offer, it turns out, was contingent on a dean who has since left.' },
        ],
      },
      { label: 'Politely decline', fx: { sanity: 1, flag: { leveraged: 1 } }, text: 'You stay. Nobody here will ever know you were wanted, which is the traditional reward for loyalty.' },
    ],
  },
  {
    id: 'recruiter',
    from: 'Talent Team, a Frontier AI Lab',
    subj: 'Wet-Lab Verification Lead (4x your salary)',
    body: 'Our model generates about thirty thousand candidate discoveries a week and we have run out of people who can check them. We need scientists with real bench experience and, ideally, low expectations of autonomy. Compensation is four times your current salary. There is a chef.',
    need: { after: 26, noFlag: 'recruited' },
    weight: 3,
    choices: [
      { label: 'Take the job. Close the lab.', fx: { op: 'end:soldout' }, text: 'You sign. The offer letter thanks you, specifically, for your hands.' },
      { label: 'Decline, then look up what a chef costs', fx: { sanity: -4, flag: { recruited: 1 } }, text: 'You stay for the science. You think about the chef every day at 12:15, at your desk, over a vending machine granola bar.' },
      { label: 'Forward the offer to your Chair, "FYI"', fx: { funds: 60000, flag: { recruited: 1, leveraged: 1 } }, text: 'A $60,000 "retention supplement" materializes. The Chair asks, lightly, whether the AI lab is hiring Chairs.' },
    ],
  },

  // ───────────────────────────── papers and prestige
  {
    id: 'scooped',
    from: 'Journal Alerts',
    subj: 'New in Nurture: a paper that is your paper',
    body: 'A lab with four times your budget has just published your main result. Their Figure 1 is your Figure 1 with more mice. They cite you, once, in the supplement, as "others".',
    need: { minData: 20, after: 8 },
    weight: 3,
    choices: [
      { label: 'Rush out what you have, anywhere, now', fx: { dataPct: -0.4, op: 'quickPaper' }, text: 'You write for 96 hours. The manuscript goes to a society journal as "an independent confirmation", which is academic for "we were second".' },
      { label: 'Pivot. Find the angle they missed.', fx: { dataPct: -0.25, sanity: -5, morale: -3 }, text: 'A quarter of your data is now background. But there is a hole in their story, and you know where it is.' },
      {
        label: '"Our approach is orthogonal." Carry on.',
        roll: [
          { p: 0.4, fx: { rep: 1 }, text: 'It turns out their result has a problem and yours explains it. Being second, for once, is being right.' },
          { p: 0.6, fx: { dataPct: -0.3, morale: -5 }, text: 'Every reviewer asks what is new here. Nothing is new here. You lose a third of your data to "prior art".' },
        ],
      },
    ],
  },
  {
    id: 'reviewer2',
    from: 'Editorial Mismanager',
    subj: 'A request from Reviewer 2 regarding "{paper}"',
    body: 'Before rendering a decision, Reviewer 2 asks that you repeat the central experiment "in a more relevant system" and generate a knockout mouse. Reviewer 2 notes that this "should be straightforward".',
    need: { paper: 'review', after: 4 },
    weight: 3,
    once: false,
    cooldown: 18,
    choices: [
      { label: 'Do the experiments', fx: { data: -9, op: 'paperBoost' }, text: 'You do them. They show the same thing. Reviewer 2 is "largely satisfied", which is the most joy Reviewer 2 can express.' },
      {
        label: 'Argue, politely, for four pages',
        roll: [
          { p: 0.45, fx: { op: 'paperBoost' }, text: 'The editor overrules Reviewer 2. You have made an enemy you will never be able to identify.' },
          { p: 0.55, fx: { op: 'paperKill', sanity: -4 }, text: 'Your rebuttal is described as "combative". The manuscript is rejected. Reviewer 2 signs off: "Best wishes".' },
        ],
      },
      { label: 'Add a paragraph of "limitations" and hope', fx: { sanity: -1 }, text: 'You concede everything in the Discussion and change nothing in the Results. The decision will be what it will be.' },
    ],
  },
  {
    id: 'bigname',
    from: 'Dr. Big Name',
    subj: 'Collaboration?',
    body: 'I hear you have a nice dataset on exactly what my lab is writing up for a glam journal. We would love to "include" it. You would of course be an author. The position can be discussed, in the sense that I will tell you what it is.',
    need: { minData: 18, after: 8 },
    weight: 2,
    choices: [
      { label: 'Send the data. Middle authorship counts.', fx: { data: -14, impact: 2.5, rep: 1 }, text: 'You are author 14 of 31, between a rotation student and a company. The committee will count it, in small type.' },
      {
        label: 'Ask for co-corresponding authorship',
        roll: [
          { p: 0.35, fx: { data: -14, impact: 7, rep: 3 }, text: 'To your astonishment, they agree. Your name has a little envelope next to it in a glam journal. You stare at the envelope for a long time.' },
          { p: 0.65, fx: { sanity: -4 }, text: 'You never hear back. Their paper comes out without you, with a dataset suspiciously like yours, generated in "a parallel effort".' },
        ],
      },
      { label: 'Decline. It is your story.', fx: { sanity: 1 }, text: 'You keep your data and your pride. Their paper will come out first. Yours will be better. Only one of these matters to a search engine.' },
    ],
  },
  {
    id: 'reviewreq',
    from: 'Journal of Reasonable Findings',
    subj: 'Invitation to review (due in 10 days)',
    body: 'We invite you to review a manuscript in your area. It is 94 pages with 31 supplementary figures. You may recognize the work: it is from your main competitor, and it overlaps with what your lab is doing right now.',
    need: { after: 6, minImpact: 2 },
    weight: 2,
    once: false,
    cooldown: 20,
    choices: [
      { label: 'Review it fairly and fast', fx: { sanity: -4, rep: 2 }, text: 'You write a careful, constructive review. The editor adds you to a list titled "reliable", from which there is no escape.' },
      { label: 'Give it to your postdoc "as training"', fx: { rep: 1, morale: -3 }, text: 'Your postdoc writes an excellent review. You sign it. This is how you were trained, too.' },
      { label: 'Declare the conflict and decline', fx: { sanity: 1 }, text: 'You do the ethical thing. Nobody notices. That is what makes it the ethical thing.' },
    ],
  },
  {
    id: 'predconf',
    from: 'World Congress of Science & Wellness',
    subj: 'KEYNOTE INVITATION!! Esteemed Dr. {pi}',
    body: 'Greetings of the day! In view of your eminent contribution to "Science", we invite you as KEYNOTE SPEAKER at the 14th World Congress in a five-star resort. Registration (keynote rate): $3,900.',
    need: { after: 5 },
    weight: 1,
    choices: [
      { label: 'Delete', fx: {}, text: 'Deleted. Eleven more arrive by lunch, including one addressed to "Dr. Lab Tycoon".' },
      { label: 'Go. You need a vacation and a line on the CV.', fx: { funds: -3900, sanity: 9, rep: -1 }, text: 'There are six attendees, all keynotes. The pool is excellent. You list it under "Invited Talks" and hope nobody clicks.' },
    ],
  },
  {
    id: 'hype',
    from: 'Science Communications',
    subj: 'A celebrity just posted about your field',
    body: 'A man with 190 million followers has posted that {field} is "the most important thing nobody is talking about". Reporters are calling. One has asked if you can "do a cure" by Friday.',
    need: { after: 9, minImpact: 2 },
    weight: 2,
    choices: [
      {
        label: 'Ride it: interviews, a thread, a preprint',
        fx: { sanity: -3 },
        roll: [
          { p: 0.6, fx: { rep: 4, op: 'opp:found' }, text: 'You are quoted accurately in two outlets and insanely in a third. A foundation notices and opens a call in your area.' },
          { p: 0.4, fx: { rep: -2 }, text: 'Your careful quote is headlined "SCIENTIST: CURE IS HERE". Your colleagues forward it to each other with no message. That is the message.' },
        ],
      },
      { label: 'Stay out of it', fx: { sanity: 1 }, text: 'The attention moves on within the week, to a different field and a different man.' },
    ],
  },
  {
    id: 'mice',
    from: 'Animal Resources Center',
    subj: 'Per diem rate adjustment',
    body: 'Effective immediately, the per-cage rate rises 38% to reflect "enhanced enrichment". The enrichment is a cardboard tube. Your colony census is attached; it is larger than you remembered.',
    need: { after: 7, minStaff: 2 },
    weight: 2,
    choices: [
      { label: 'Pay it', fx: { cost: 1100 }, text: 'The mice get their tube. They seem to like the tube. You are paying $1,100 a month for the tube.' },
      { label: 'Cull to the essential lines', fx: { data: -6, morale: -3 }, text: 'You cut the colony by half. The line you eliminate is, of course, the one Reviewer 2 will ask for.' },
      { label: 'Cryopreserve the spare lines', fx: { funds: -8000 }, text: 'Eight thousand dollars and the lines are safely frozen, where they will stay until the freezer has an opinion about it.' },
    ],
  },
  {
    id: 'guest',
    from: 'Seminar Committee',
    subj: 'Can you host Thursday\'s speaker?',
    body: 'A very famous scientist is visiting. Hosting means: airport pickup at 6 AM, eleven half-hour meetings, a dinner where she will ask what you work on and then tell you what you should work on instead.',
    need: { after: 4 },
    weight: 2,
    once: false,
    cooldown: 24,
    choices: [
      { label: 'Host', fx: { sanity: -4, funds: -600, rep: 3 }, text: 'She remembers your name by dessert. Six months from now she will be on a panel that matters to you, and she will remember the wine.' },
      { label: 'Suggest the other assistant professor', fx: {}, text: 'They host. They get the letter of support. You get Thursday.' },
    ],
  },
  {
    id: 'wellness',
    from: 'Office of Faculty Wellness',
    subj: 'You have been selected for a Resilience Coach',
    body: 'Our records indicate you sent 214 emails between midnight and 4 AM last month. You have been assigned a Resilience Coach. The first session is Sunday at 7 AM. Missing it will be noted in your file.',
    need: { maxSanity: 45 },
    weight: 4,
    choices: [
      { label: 'Go to the coaching', fx: { sanity: 5 }, text: 'The coach suggests "boundaries". You laugh until you cry, then just cry, and it does, actually, help a little.' },
      { label: 'Take an actual week off instead', fx: { sanity: 12, data: -4, morale: 2 }, text: 'You turn the phone off for a week. The lab does not burn down. This is deeply reassuring and slightly insulting.' },
      { label: 'Reply at 3 AM that you are fine', fx: { sanity: -3 }, text: 'Your reply is added to the dataset.' },
    ],
  },
];
