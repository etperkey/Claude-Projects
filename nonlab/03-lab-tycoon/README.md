# Lab Tycoon: Academic Survival Simulator

A dark satire of running a research lab. You have a startup package, a basement
lab, six years, and one tenure committee. Play it at
<https://eperkey.org/games/LabTycoon/>.

Version 2 is a full rewrite. The first version was a Phaser 3 prototype; this
one has no game framework at all.

## How it plays

Each turn is one month, and the tenure clock runs for 72 of them.

- **Focus.** Each month you put your own time into one thing: the bench, writing
  papers, writing grants, mentoring, or resting.
- **People.** Hire students, postdocs, techs and staff scientists. Each has a
  skill, a salary, a morale bar and a trait. They produce data. They also quit.
- **Papers.** Spend data on a manuscript and pick a journal tier. Glam journals
  count most and take almost nothing. A rejection can go down a tier for free.
- **Grants.** The big federal awards are always open. Smaller calls come and go
  with deadlines. A rejected application can be resubmitted once.
- **Email.** About 40 events arrive as emails with two or three answers each. The
  cost of each answer is shown before you choose.
- **Endings.** Tenure, denial, running out of money, burning out, or taking the
  job at the AI lab.

The tenure committee's arithmetic is visible on the Tenure tab the whole time.

## Layout

```
src/
  main.js        entry: injects the fonts and the stylesheet, then mounts the game
  sim/           the simulation: pure functions over one plain state object
    config.js      every tuning number
    state.js       new game, save and load
    formulas.js    derived values (burn rate, runway, odds)
    actions.js     what the player can do
    tick.js        what one month does
    events.js      picking and resolving email events
    fx.js          the effect language events are written in
    tenure.js      the third-year review and the tenure case
    bots.js        scripted players for tests and balance
  content/       the writing: people, journals, grants, gear, events, headlines
  gfx/           the pixel-art lab, drawn in code on a 320x180 canvas
  audio/         sound effects and music, synthesised with WebAudio
  ui/            the interface: plain DOM and one stylesheet
tests/           node:test suite for the simulation and the content
tools/           balance.mjs plays hundreds of games and prints the outcomes
```

The simulation never touches the page, so it runs under Node. The random
generator's state lives in the game object, which makes a game reproducible
from its seed and makes a save file a single `JSON.stringify`.

## Develop

```bash
npm install
npm run dev        # dev server
npm test           # simulation and content tests
npm run balance    # 300 games per bot: endings, papers, grants, score
npm run build      # writes dist/
```

`npm run build` produces `dist/index.html`, `dist/assets/lab-tycoon.js` and
three font files. The stylesheet is inside the script. To publish, copy the
contents of `dist/` into `public/games/LabTycoon/` of the website repository.

The fonts are separate files because the website's Content-Security-Policy
only allows fonts from its own origin. A font embedded in the script as a
`data:` URI works locally and is refused on the live site.

## Changing the game

- **Difficulty** is in `src/sim/config.js` and the tables in
  `src/content/catalog.js`. Run `npm run balance` after a change. The target is
  that a careful player gets tenure a little more than half the time.
- **A new event** is one object in `src/content/events.js`. Its effects are
  written in the small language `src/sim/fx.js` understands, and the same
  description both applies the effect and prints the cost chips on the button.
  `npm test` checks every event for unknown effects and missing text.
- **Saves** are in `localStorage` under `labTycoon.v2`. Raise `SAVE_VERSION` in
  `src/sim/state.js` when a change would break an old save.

## Tone

The jokes are about institutions: funding, peer review, administration, and the
arrival of AI in science. People in the game are invented and no real person,
journal, university or company is named.
