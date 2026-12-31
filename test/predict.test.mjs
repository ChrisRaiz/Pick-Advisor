import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kWeights as w } from '../src/weights.ts';
import { similarity } from '../src/traits.ts';
import { buildTailoring } from '../src/tailoring.ts';
import { predict, rankPicks, pickableHeroes, mapFit } from '../src/predict.ts';
import { swapValue } from '../src/swap.ts';

const trait = (role, aimTypes, aimDemand, difficulty, mobility, range) =>
  ({ role, aimTypes, aimDemand, difficulty, mobility, range });
const traits = {
  Widowmaker: trait('Damage', ['hitscan', 'projectile'], 5, 5, 3, 'long'),
  Cassidy: trait('Damage', ['hitscan', 'projectile', 'lock-on'], 5, 3, 2, 'mid'),
  Sojourn: trait('Damage', ['projectile', 'hitscan'], 5, 4, 4, 'long'),
  Reinhardt: trait('Tank', ['melee', 'projectile'], 1, 2, 2, 'short'),
  Ana: trait('Support', ['projectile', 'hitscan'], 4, 4, 1, 'long'),
  Kiriko: trait('Support', ['projectile'], 4, 3, 4, 'mid'),
  Pharah: trait('Damage', ['projectile'], 3, 3, 5, 'mid')
};
const baseline = (extra = {}) => ({
  heroes: Object.fromEntries(Object.keys(traits).map(h => [h, { win: 50, pick: 5 }])),
  maps: {}, modes: {}, matchups: {}, synergies: {}, ...extra
});
const none = buildTailoring([], w);
const context = (b = baseline(), t = none, newHeroPenalty = false) =>
  ({ baseline: b, tailoring: t, traits, weights: w, newHeroPenalty });
const match = (extra = {}) => ({ map: 'Ilios', mode: 'Control', hero: 'Ana', allies: [], enemies: [], ...extra });
const results = (count, wins, extra = {}) => Array.from({ length: count }, (_, i) =>
  ({ hero: 'Ana', map: 'Ilios', mode: 'Control', enemies: [], won: i < wins, expected: 50, weight: 1, ...extra }));
const points = (p, factor) => (p.breakdown.find(l => l.factor === factor) || { points: 0 }).points;
const near = (actual, expected, by = 0.05) =>
  assert.ok(Math.abs(actual - expected) <= by, `${actual} is not close to ${expected}`);

test('an average match with no data is even', () => {
  assert.equal(predict(match(), context()).chance, 50);
});

test('unknown maps, heroes and matchups fall back to even instead of failing', () => {
  const p = predict(match({ hero: 'Brand New', map: 'Nowhere', enemies: ['Mystery'] }), context());
  assert.equal(p.chance, 50);
});

test('the breakdown always adds up to the win chance', () => {
  const b = baseline({
    maps: { Ilios: { Ana: 5, Pharah: 3 } },
    matchups: { Ana: { Pharah: -30 } },
    synergies: { Ana: { Reinhardt: 9 } }
  });
  b.heroes.Ana.win = 53;
  const t = buildTailoring(results(300, 260), w);
  const p = predict(match({ allies: ['Reinhardt'], enemies: ['Pharah'] }), context(b, t, true));
  near(50 + p.breakdown.reduce((sum, l) => sum + l.points, 0), p.chance, 1e-9);
});

test('a map adds its points on top of the hero win rate', () => {
  const b = baseline({ maps: { Ilios: { Ana: 2 } } });
  b.heroes.Ana.win = 53;
  const p = predict(match(), context(b));
  near(points(p, 'hero'), 3);
  near(points(p, 'map'), 2 * w.trust.map);
});

test('the enemy team lowers the win chance the same way allies raise it', () => {
  const b = baseline();
  b.heroes.Pharah.win = 54;
  const ally = predict(match({ allies: ['Pharah'] }), context(b)).chance;
  const enemy = predict(match({ enemies: ['Pharah'] }), context(b)).chance;
  near(ally - 50, 50 - enemy);
  assert.ok(ally > 50);
});

test('many counters cannot move the odds past the limit', () => {
  const b = baseline({ matchups: { Ana: { Pharah: -20, Cassidy: -20 } } });
  const p = predict(match({ enemies: ['Pharah', 'Cassidy'] }), context(b));
  assert.equal(points(p, 'matchups'), -w.limit.matchups);
});

test('five matches count far less than 500 at the same win rate', () => {
  const few = predict(match(), context(baseline(), buildTailoring(results(5, 3), w)));
  const many = predict(match(), context(baseline(), buildTailoring(results(500, 300), w)));
  assert.ok(few.chance - 50 < 2.2, `${few.chance}`);
  assert.ok(many.chance - 50 > 9, `${many.chance}`);
  assert.ok(few.margin > many.margin * 2);
});

test('500 and 1,000 matches give nearly the same result', () => {
  const at = n => predict(match(), context(baseline(), buildTailoring(results(n, n * 0.6), w))).chance;
  near(at(1000), at(500), 0.6);
});

test('a player who beats the baseline by 8 on Ana sees most of that in the odds', () => {
  const t = buildTailoring(results(500, 290), w);
  near(predict(match(), context(baseline(), t)).chance, 58, 0.6);
});

test('general skill, shown on several heroes, also raises heroes never used', () => {
  const played = ['Ana', 'Cassidy', 'Sojourn', 'Reinhardt', 'Pharah'];
  const chanceFor = r => predict(match({ hero: 'Kiriko' }), context(baseline(), buildTailoring(r, w))).chance;
  const several = chanceFor(played.flatMap(hero => results(100, 58, { hero })));
  assert.ok(several > 54, `${several}`);
  assert.ok(chanceFor(results(500, 290)) < several);
});

test('results that only match the baseline add nothing', () => {
  const t = buildTailoring(results(500, 290, { expected: 58 }), w);
  near(predict(match(), context(baseline(), t)).chance, 50);
});

test('beating a statistical counter shrinks its penalty', () => {
  const b = baseline({ matchups: { Ana: { Pharah: -8 } } });
  const m = match({ enemies: ['Pharah'] });
  const t = buildTailoring([
    ...results(200, 100),
    ...results(100, 65, { enemies: ['Pharah'], expected: 46 })
  ], w);
  const p = predict(m, context(b, t));
  assert.ok(points(p, 'yourMatchups') > 4, `${points(p, 'yourMatchups')}`);
  assert.ok(p.chance > predict(m, context(b)).chance);
});

test('similarity follows aim, difficulty, mobility and range', () => {
  near(similarity(traits.Sojourn, traits.Widowmaker), 0.88, 0.02);
  near(similarity(traits.Cassidy, traits.Widowmaker), 0.78, 0.02);
  assert.ok(similarity(traits.Reinhardt, traits.Widowmaker) < 0.3);
  assert.equal(similarity(traits.Ana, traits.Ana), 1);
});

test('the new hero penalty fades with matches and with similar heroes', () => {
  const penalty = t => points(predict(match({ hero: 'Widowmaker' }), context(baseline(), t, true)), 'newHero');
  const on = (hero, n) => buildTailoring(results(n, n / 2, { hero }), w);
  assert.equal(penalty(none), -5);
  near(penalty(on('Widowmaker', 40)), -2.5);
  assert.ok(penalty(on('Cassidy', 100)) > penalty(on('Reinhardt', 100)) + 1);
});

test('rarely picked heroes start with a larger penalty', () => {
  const b = baseline();
  b.heroes.Widowmaker.pick = 3;
  assert.equal(points(predict(match({ hero: 'Widowmaker' }), context(b, none, true)), 'newHero'), -6);
});

test('ordinary matchups leave room below the limit', () => {
  const b = baseline({ matchups: { Ana: { Pharah: 5, Cassidy: 5, Reinhardt: 5 } } });
  const p = predict(match({ enemies: ['Pharah', 'Cassidy', 'Reinhardt'] }), context(b));
  assert.ok(points(p, 'matchups') < w.limit.matchups / 2);
});

test('the new hero penalty can be turned off', () => {
  const p = predict(match({ hero: 'Widowmaker' }), context(baseline(), none, false));
  assert.equal(points(p, 'newHero'), 0);
});

test('heroes named at setup count as experience', () => {
  const t = buildTailoring([], w, ['Widowmaker']);
  near(points(predict(match({ hero: 'Widowmaker' }), context(baseline(), t, true)), 'newHero'), -2.5);
});

test('picks are ranked best first and the penalty never hides a hero', () => {
  const b = baseline();
  b.heroes.Kiriko.win = 54;
  const picks = rankPicks(match(), ['Widowmaker', 'Ana', 'Kiriko'], context(b, none, true));
  assert.deepEqual(picks.map(p => p.hero), ['Kiriko', 'Ana', 'Widowmaker']);
});

test('only heroes the player can pick are offered', () => {
  assert.deepEqual(
    pickableHeroes(traits, { role: 'Damage', banned: ['Pharah'], taken: ['Sojourn'], never: ['Cassidy'] }),
    ['Widowmaker']
  );
  assert.equal(pickableHeroes(traits, {}).length, Object.keys(traits).length);
});

const swap = (extra = {}) => swapValue(
  { gain: 6, secondsOnHero: 0, secondsLeft: 600, matchSeconds: 60, swapsSoFar: 0, playedBefore: false, ...extra }, w);

test('a clear gain early in the match is worth a swap', () => {
  assert.equal(swap().suggest, true);
  assert.equal(swap({ gain: 2 }).suggest, false);
});

test('time on a hero makes leaving it cost more', () => {
  assert.ok(swap({ secondsOnHero: 480 }).net < swap({ secondsOnHero: 30 }).net - 2);
});

test('returning to a hero with perks costs less than starting a new one', () => {
  const s = { secondsOnHero: 480 };
  assert.ok(swap({ ...s, playedBefore: true }).net > swap(s).net);
});

test('a swap near the end is worth less', () => {
  assert.equal(swap({ secondsLeft: 30 }).suggest, false);
});

test('repeated quick swaps are discouraged and flagged', () => {
  const s = swap({ swapsSoFar: 4, matchSeconds: 300 });
  assert.equal(s.suggest, false);
  assert.equal(s.overSwapping, true);
  assert.equal(swap({ swapsSoFar: 3, matchSeconds: 900 }).overSwapping, false);
});

test('map fit runs from 0 for the worst hero on a map to 100 for the best', () => {
  const b = baseline({ maps: { Ilios: { Ana: -0.5, Kiriko: 0.1, Pharah: 0.2, Sojourn: 0.2, Cassidy: 0.9 } } });
  assert.equal(mapFit(b, 'Ilios', 'Ana'), 0);
  assert.equal(mapFit(b, 'Ilios', 'Kiriko'), 25);
  assert.equal(mapFit(b, 'Ilios', 'Pharah'), mapFit(b, 'Ilios', 'Sojourn'));
  assert.equal(mapFit(b, 'Ilios', 'Cassidy'), 100);
});

test('map fit is left out when there is no data', () => {
  assert.equal(mapFit(baseline(), 'Ilios', 'Ana'), undefined);
  assert.equal(mapFit(baseline({ maps: { Ilios: { Ana: 1 } } }), 'Ilios', 'Mystery'), undefined);
});

test('map points count in full, up to the limit', () => {
  const mapPoints = value =>
    points(predict(match(), context(baseline({ maps: { Ilios: { Ana: value } } }))), 'map');
  assert.equal(mapPoints(2), 2);
  assert.equal(mapPoints(9), w.limit.map);
});

const escort = (count, wins) => ['Dorado', 'Havana', 'Rialto', 'Junkertown']
  .flatMap(map => results(count, wins, { map, mode: 'Escort' }));

test('results in a mode carry over to maps of that mode never played', () => {
  const t = buildTailoring([...escort(25, 17), ...results(100, 50)], w);
  const on = (map, mode) => predict(match({ map, mode }), context(baseline(), t));
  const route = on('Route 66', 'Escort');
  assert.ok(points(route, 'yourMode') > 2, `${points(route, 'yourMode')}`);
  assert.ok(route.chance > on('Busan', 'Control').chance + 3);
});

test('results on one map mostly stay on that map until other maps agree', () => {
  const modePoints = r => points(predict(match({ map: 'Route 66', mode: 'Escort' }),
    context(baseline(), buildTailoring([...r, ...results(100, 50)], w))), 'yourMode');
  assert.ok(modePoints(results(100, 68, { map: 'Dorado', mode: 'Escort' })) < modePoints(escort(25, 17)));
});

test('matches with an unknown mode are not grouped together', () => {
  const t = buildTailoring(results(100, 80, { mode: undefined }), w);
  assert.equal(points(predict(match({ mode: undefined }), context(baseline(), t)), 'yourMode'), 0);
});

test('the levels of tailoring share the matches exactly once', () => {
  near(Object.values(w.tailoringShare).reduce((sum, v) => sum + v, 0), 1, 1e-9);
});

test('a map without statistics uses a reduced average of its mode', () => {
  const b = baseline({ maps: { Ilios: { Ana: 3 } }, modes: { Control: { Ana: 2 } } });
  const mapPoints = extra => points(predict(match(extra), context(b)), 'map');
  assert.equal(mapPoints({ map: 'Brand New' }), 2 * w.trust.modeAverage);
  assert.equal(mapPoints({ map: 'Ilios' }), 3);
  assert.equal(mapPoints({ map: 'Brand New', mode: undefined }), 0);
});

test('all-time hours shrink the new-to-hero penalty but change nothing else', () => {
  const run = hours => predict(match({ hero: 'Widowmaker' }), { ...context(baseline(), none, true), hours });
  const [unknown, some, veteran] = [undefined, { Widowmaker: 5 }, { Widowmaker: 1000 }].map(run);
  const penalty = p => points(p, 'newHero');
  assert.ok(penalty(unknown) < penalty(some) && penalty(some) < penalty(veteran));
  assert.ok(penalty(veteran) > -0.1);
  assert.equal(veteran.margin, unknown.margin, 'old hours say nothing about current results');
});
