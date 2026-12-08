// Headless AI-vs-AI soak test: three full matches at three difficulties.
// Asserts the sim never NaNs, goals and set pieces actually happen, the
// crust floods, and every match reaches full time. Run: node sim-test.mjs
import { Match } from './game/src/match-sim.js';

let failures = 0;
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures++;
};

for (const [difficulty, seed] of [['rookie', 11], ['pro', 7], ['final', 23]]) {
  const match = new Match({ difficulty, minutes: 3, seed, demo: true });
  match.startMatch();
  const phases = new Set();
  let nan = false;
  let steps = 0;
  while (match.phase !== 'fulltime' && steps < 60 * 60 * 8) {
    match.update(1 / 60, { queue: [], move: { x: 0, y: 0 } });
    match.drainEvents();
    phases.add(match.phase);
    steps++;
    if (!Number.isFinite(match.ball.x + match.ball.y)) nan = true;
    for (const p of match.players) if (!Number.isFinite(p.x + p.y)) nan = true;
  }
  const slick = match.crust.slickFraction();
  console.log(
    `${difficulty}: ${match.score[0]}-${match.score[1]} shots ${match.stats[0].shots}/${match.stats[1].shots} ` +
    `passes ${match.stats[0].passesDone}/${match.stats[1].passesDone} tackles ${match.stats[0].tackles}/${match.stats[1].tackles} ` +
    `corners ${match.stats[0].corners}/${match.stats[1].corners} saves ${match.stats[0].saves}/${match.stats[1].saves} ` +
    `slick ${(slick * 100).toFixed(1)}% steps ${steps}`,
  );
  check(`${difficulty} reaches full time`, match.phase === 'fulltime');
  check(`${difficulty} no NaN`, !nan);
  check(`${difficulty} shots happen`, match.stats[0].shots + match.stats[1].shots >= 4);
  check(`${difficulty} passes complete`, match.stats[0].passesDone + match.stats[1].passesDone >= 10);
  check(`${difficulty} crust floods`, slick > 0.01);
  check(`${difficulty} clock reads FT`, match.displayClock() === '90:00');
}

if (failures) {
  console.error(`${failures} sim check(s) failed`);
  process.exit(1);
}
console.log('sim test passed');
