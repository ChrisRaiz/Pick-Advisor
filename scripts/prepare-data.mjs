// Turns the collected CSVs in data/ into the smaller, corrected files in data/model/, and into
// the two files the app loads from public/data/. Git ignores all of them.
// Run from the project folder: node scripts/prepare-data.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';

const kAll = 'All Ranks';
const kFormats = [
  { mode: '5V5', heroes: '03', loses: '08', beats: '10', synergies: '12', bans: '14', maps: '17', banRates: '21' },
  { mode: '6V6', heroes: '04', loses: '09', beats: '11', synergies: '13', bans: '15', maps: '18' }
];
const kAllMaps = 'All Maps';
const kBanRanks = { 'All Tiers': kAll, 'Grandmaster and Champion': 'Grandmaster+' };
const kPer10 = ['kills', 'deaths', 'assists', 'damage', 'healing', 'mitigation'].map(s => `${s}_per10`);

function readCsv(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r/g, '');
  const rows = [[]];
  // Each match is one cell, quoted or not, and what ends it
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/g)) {
    rows.at(-1).push(quoted === undefined ? plain : quoted.replace(/""/g, '"'));
    if (end === '\n') rows.push([]);
  }
  const [header, ...body] = rows.filter(r => r.length > 1);
  return body.map(r => Object.fromEntries(header.map((name, i) => [name, r[i] ?? ''])));
}

const cell = v => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v);

function writeCsv(name, rows) {
  const header = Object.keys(rows[0]);
  const lines = [header, ...rows.map(r => header.map(h => r[h]))].map(r => r.map(cell).join(','));
  fs.writeFileSync(`data/model/${name}.csv`, lines.join('\n') + '\n');
  console.log(`${name}.csv: ${rows.length} rows`);
}

const round = v => Math.round(v * 100) / 100 || 0;
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const slug = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Slope of a line through zero
const slope = pairs =>
  pairs.reduce((t, [x, y]) => t + x * y, 0) / pairs.reduce((t, [x]) => t + x * x, 0);

const source = {};
for (const file of fs.readdirSync('data').filter(f => /^\d\d_.*\.csv$/.test(f))) {
  source[file.slice(0, 2)] = readCsv(`data/${file}`);
}

const out = { heroes: [], maps: [], matchups: [], synergies: [], profiles: [], map_styles: [], bans: [] };

for (const format of kFormats) {
  const { mode } = format;
  const heroRows = source[format.heroes];
  const heroes = [...new Set(heroRows.map(r => r.hero))].sort();
  const ranks = [...new Set(heroRows.map(r => r.rank))];
  const stats = Object.fromEntries(heroRows.map(r => [`${r.rank}|${r.hero}`, r]));
  const strength = (rank, hero) => stats[`${rank}|${hero}`].win_rate_pct - 50;
  const byRank = rows => rows.filter(r => r.rank !== kAll);

  // The site pulls small samples towards 50%. Work out how strongly, then pull towards the
  // hero's All Ranks value instead.
  const error = k => byRank(heroRows).reduce((t, r) => {
    const n = +r.sample_matches;
    return t + (r.win_rate_pct - 50 - n / (n + k) * strength(kAll, r.hero)) ** 2;
  }, 0);
  let halfTrust = 0;
  while (error(halfTrust + 10) < error(halfTrust)) halfTrust += 10;

  for (const r of heroRows) {
    const all = stats[`${kAll}|${r.hero}`];
    const n = +r.sample_matches;
    const missing = r.rank === kAll ? 0 : halfTrust / (n + halfTrust);
    const per10 = r.kills_per10 === '' ? all : r;
    out.heroes.push({
      mode, rank: r.rank, hero: r.hero, role: r.role,
      win_rate_pct: round(+r.win_rate_pct + missing * strength(kAll, r.hero)),
      win_rate_pct_source: +r.win_rate_pct,
      pick_rate_pct: +r.pick_rate_pct, matches: n, confidence: r.confidence,
      ...Object.fromEntries(kPer10.map(s => [s, +per10[s]])),
      per10_from: per10 === r ? 'rank' : 'all_ranks'
    });
  }

  // Map win rates are pulled towards 50% much harder than hero win rates. kept is the part of a
  // hero's strength that survives at each confidence level.
  const mapRows = source[format.maps];
  const kept = {};
  for (const confidence of new Set(mapRows.map(r => r.confidence))) {
    kept[confidence] = Math.min(1, slope(mapRows.filter(r => r.confidence === confidence)
      .map(r => [strength(r.rank, r.hero), r.win_rate_pct - 50])));
  }
  const mapEffect = {};
  for (const r of mapRows) {
    mapEffect[`${r.rank}|${r.map}|${r.hero}`] = {
      confidence: r.confidence,
      kept: kept[r.confidence],
      points: r.win_rate_pct - 50 - kept[r.confidence] * strength(r.rank, r.hero)
    };
  }
  // A map can't make every hero better, so remove what all heroes on it share
  const mapNames = [...new Set(mapRows.map(r => r.map))].sort();
  for (const rank of ranks) for (const map of mapNames) {
    const effects = heroes.map(h => mapEffect[`${rank}|${map}|${h}`]).filter(Boolean);
    const shared = effects.length ? mean(effects.map(e => e.points)) : 0;
    effects.forEach(e => { e.points -= shared; });
  }
  for (const rank of ranks) for (const map of mapNames) for (const hero of heroes) {
    const all = mapEffect[`${kAll}|${map}|${hero}`];
    const own = rank === kAll ? undefined : mapEffect[`${rank}|${map}|${hero}`];
    out.maps.push({
      mode, rank, map, hero,
      map_points: round(own ? own.points + (1 - own.kept) * all.points : all.points),
      confidence: (own || all).confidence,
      from: rank === kAll || !own ? 'all_ranks' : 'rank_and_all_ranks'
    });
  }

  // Matchups. Positive means hero does well against enemy.
  const bySlug = Object.fromEntries(heroes.map(h => [slug(h), h]));
  const full = {};
  for (const r of source[16].filter(row => row.mode === mode)) {
    full[`${r.counter_hero}|${bySlug[slug(r.hero_slug)]}`] = +r.counter_rating;
  }
  const own = {};
  const seen = (rank, hero, enemy, rating, confidence) => {
    // A rank page without enough data shows the All Ranks number instead
    if (rank === kAll || Math.abs(rating - full[`${hero}|${enemy}`]) < 0.05) return;
    const known = own[`${rank}|${hero}|${enemy}`];
    own[`${rank}|${hero}|${enemy}`] = { rating, confidence: confidence || known?.confidence };
    own[`${rank}|${enemy}|${hero}`] = { rating: -rating, confidence: confidence || known?.confidence };
  };
  for (const r of source[format.bans]) seen(r.rank, r.ban_hero, r.hero, +r.counter_rating_vs_hero, r.confidence);
  for (const r of source[format.beats]) seen(r.rank, r.hero, r.countered_hero, +r.counter_rating, r.confidence);
  for (const r of source[format.loses]) seen(r.rank, r.counter_hero, r.hero, +r.counter_rating, r.confidence);

  // How far rank numbers sit from All Ranks at the best confidence is taken as real difference
  // between ranks. Anything beyond that at lower confidence is noise.
  const spread = {};
  for (const [key, { rating, confidence }] of Object.entries(own)) {
    (spread[confidence] ??= []).push((rating - full[key.slice(key.indexOf('|') + 1)]) ** 2);
  }
  const real = Math.min(...Object.values(spread).filter(s => s.length > 100).map(mean));
  const trust = Object.fromEntries(Object.entries(spread).map(([c, s]) => [c, Math.min(1, real / mean(s))]));

  for (const rank of ranks) {
    const rating = (hero, enemy) => {
      const all = full[`${hero}|${enemy}`];
      const o = own[`${rank}|${hero}|${enemy}`];
      return o ? all + trust[o.confidence] * (o.rating - all) : all;
    };
    const pick = h => +stats[`${rank}|${h}`].pick_rate_pct;
    // How the hero does against everyone is already in its win rate, so it's removed here
    const general = Object.fromEntries(heroes.map(h => {
      const others = heroes.filter(e => e !== h);
      return [h, others.reduce((t, e) => t + pick(e) * rating(h, e), 0) /
        others.reduce((t, e) => t + pick(e), 0)];
    }));
    heroes.forEach((hero, i) => heroes.slice(i + 1).forEach(enemy => {
      const o = own[`${rank}|${hero}|${enemy}`];
      out.matchups.push({
        mode, rank, hero, enemy,
        matchup_points: round(rating(hero, enemy) - general[hero] + general[enemy]),
        rating_all_ranks: full[`${hero}|${enemy}`],
        rating_at_rank: o ? o.rating : '',
        confidence: o ? o.confidence : '',
        from: o ? 'rank_and_all_ranks' : 'all_ranks'
      });
    }));
  }

  // Synergies. The site's combined win rate is both heroes' win rates added together plus the
  // pair's bonus, so the bonus can be worked out where only the combined number is listed.
  const bonus = {};
  for (const listed of [false, true]) {
    for (const r of source[format.synergies].filter(s => (s.synergy_above_expected_pct !== '') === listed)) {
      const pair = [r.hero, r.partner].sort().join('|');
      bonus[`${r.rank}|${pair}`] = {
        points: listed ? +r.synergy_above_expected_pct
          : r.combined_win_rate_pct - 50 - strength(r.rank, r.hero) - strength(r.rank, r.partner),
        confidence: r.confidence,
        measured: listed ? 'listed' : 'worked_out'
      };
    }
  }
  const pairs = [...new Set(Object.keys(bonus).map(k => k.slice(k.indexOf('|') + 1)))].sort();
  for (const rank of ranks) for (const pair of pairs) {
    const found = bonus[`${rank}|${pair}`] || bonus[`${kAll}|${pair}`];
    if (!found) continue;
    const [hero, ally] = pair.split('|');
    out.synergies.push({
      mode, rank, hero, ally, synergy_points: round(found.points), confidence: found.confidence,
      measured: found.measured, from: bonus[`${rank}|${pair}`] ? 'rank' : 'all_ranks'
    });
  }

  const deaths = Object.fromEntries(source[20].filter(r => r.mode === mode).map(r => [r.hero, r]));
  for (const r of source['07'].filter(f => f.mode === mode)) {
    out.profiles.push({
      mode, hero: r.hero, role: r.role,
      poke_fit_pct: +r.poke_fit_pct, rush_fit_pct: +r.rush_fit_pct, dive_fit_pct: +r.dive_fit_pct,
      best_fit: r.best_fit,
      first_death_pct: deaths[r.hero].first_death_pct,
      first_death_vs_role_points: deaths[r.hero].vs_role_avg_pct_points
    });
  }

  const overview = source[19].filter(r => r.mode === mode);
  for (const r of overview) {
    const all = overview.find(o => o.map === r.map && o.rank === kAll);
    const styles = r.poke_win_rate_pct === '' ? all : r;
    out.map_styles.push({
      mode, rank: r.rank, map: r.map,
      pick_share_pct: +(r.pick_share_pct || all.pick_share_pct),
      poke_win_rate_pct: +styles.poke_win_rate_pct,
      rush_win_rate_pct: +styles.rush_win_rate_pct,
      dive_win_rate_pct: +styles.dive_win_rate_pct,
      styles_from: styles === all ? 'all_ranks' : 'rank'
    });
  }

  // Ban rates exist for 5v5 only. -1 means no data, so the rank's average over all maps fills in.
  const banRows = (source[format.banRates] || []).map(r => ({
    rank: kBanRanks[r.tier] || r.tier, map: r.map, hero: r.hero, rate: +r.ban_rate_pct
  }));
  const overall = Object.fromEntries(
    banRows.filter(r => r.map === kAllMaps).map(r => [`${r.rank}|${r.hero}`, r.rate]));
  for (const { rank, map, hero, rate } of banRows) {
    assert.ok(ranks.includes(rank) && heroes.includes(hero), `Unknown rank or hero: ${rank}, ${hero}`);
    const ban = rate < 0 ? overall[`${rank}|${hero}`] : rate;
    assert.ok(ban >= 0 && ban <= 100, `${rank}, ${map}, ${hero}: ban rate ${ban}`);
    out.bans.push({ mode, rank, map, hero, ban_rate_pct: ban, from: rate < 0 ? 'all_maps' : 'map' });
  }

  console.log(mode, { halfTrust, kept, trust });

  // Every hero, rank and map must be present, with no broken numbers
  const count = heroes.length;
  const mine = rows => rows.filter(r => r.mode === mode);
  assert.equal(mine(out.heroes).length, count * ranks.length);
  assert.equal(mine(out.maps).length, count * ranks.length * mapNames.length);
  assert.equal(mine(out.matchups).length, count * (count - 1) / 2 * ranks.length);
  assert.equal(mine(out.profiles).length, count);
  assert.equal(mine(out.map_styles).length, ranks.length * mapNames.length);
}

for (const rows of Object.values(out)) {
  for (const row of rows) for (const [name, value] of Object.entries(row)) {
    assert.ok(value !== undefined && !Number.isNaN(value), `${name} is missing in ${JSON.stringify(row)}`);
  }
}

fs.mkdirSync('data/model', { recursive: true });
Object.entries(out).forEach(([name, rows]) => writeCsv(name, rows));

const traits = {};
for (const r of readCsv('data/hero-traits.csv')) {
  const numbers = { aimDemand: +r.aim_demand, difficulty: +r.difficulty, mobility: +r.mobility };
  Object.entries(numbers).forEach(([name, v]) =>
    assert.ok(v >= 1 && v <= 5, `${r.hero}: ${name} must be 1 to 5`));
  assert.ok(['short', 'mid', 'long'].includes(r.range), `${r.hero}: unknown range "${r.range}"`);
  assert.ok(['brawl', 'dive', 'poke'].includes(r.primary_playstyle), `${r.hero}: unknown playstyle`);
  traits[r.hero] = {
    role: r.role,
    aimTypes: [r.primary_aim_type, r.secondary_aim_type_1, r.secondary_aim_type_2].filter(Boolean),
    ...numbers,
    range: r.range,
    playstyle: r.primary_playstyle,
    barrier: [r.primary_barrier_interaction, r.secondary_barrier_interaction_1].includes('provides'),
    crowdControl: Object.entries(r).some(([k, v]) => k.includes('utility') && v === 'crowd-control')
  };
}
assert.deepEqual(
  Object.keys(traits).sort(),
  [...new Set(out.heroes.map(r => r.hero))].sort(),
  'hero-traits.csv and the statistics must list the same heroes'
);

const kMapModes = ['Control', 'Escort', 'Flashpoint', 'Hybrid', 'Push'];
const kMapFeatures = ['high_ground', 'long_range', 'close_range'];
const kSituations = [
  'vs_dive', 'vs_brawl', 'vs_poke', 'with_dive', 'with_brawl', 'with_poke',
  'vs_barriers', 'vs_cc', 'vs_fliers', ...kMapFeatures
];
const words = text => text.split(' ').filter(Boolean);

const mapFeatures = {};
const mapModes = {};
const statisticMaps = new Set(out.maps.map(r => r.map));
for (const r of readCsv('data/map-traits.csv')) {
  if (!statisticMaps.has(r.map)) console.log(`${r.map}: no statistics, so the app uses its mode's average`);
  words(r.features).forEach(f => assert.ok(kMapFeatures.includes(f), `${r.map}: unknown feature ${f}`));
  assert.ok(kMapModes.includes(r.mode), `${r.map}: unknown mode "${r.mode}"`);
  mapFeatures[r.map] = words(r.features);
  mapModes[r.map] = r.mode;
}
for (const mode of new Set(out.bans.map(r => r.mode))) {
  const rows = out.bans.filter(r => r.mode === mode);
  const ranks = new Set(out.heroes.map(r => r.rank));
  assert.deepEqual([...new Set(rows.map(r => r.map))].sort(), [kAllMaps, ...Object.keys(mapModes)].sort(),
    'The ban rates and map-traits.csv must list the same maps');
  assert.equal(new Set(rows.map(r => `${r.rank}|${r.map}|${r.hero}`)).size,
    ranks.size * (Object.keys(mapModes).length + 1) * Object.keys(traits).length, 'Ban rates are missing');
}
statisticMaps.forEach(map => assert.ok(mapModes[map], `map-traits.csv: ${map} is missing`));

const perks = {};
for (const r of readCsv('data/hero-perks.csv')) {
  assert.ok(traits[r.hero], `hero-perks.csv: unknown hero ${r.hero}`);
  assert.ok(['minor', 'major'].includes(r.level), `${r.hero}: ${r.perk} must be minor or major`);
  words(r.situations).forEach(s => assert.ok(kSituations.includes(s), `${r.perk}: unknown situation ${s}`));
  (perks[r.hero] ??= []).push({
    perk: r.perk, level: r.level, default: r.default === 'yes',
    situations: words(r.situations), effect: r.effect, when: r.choose_when
  });
}
for (const hero of Object.keys(traits)) for (const level of ['minor', 'major']) {
  const choices = (perks[hero] || []).filter(p => p.level === level);
  assert.ok(choices.length < 2 || choices.filter(p => p.default).length === 1,
    `${hero} needs exactly one default ${level} perk`);
  if (choices.length !== 2) console.log(`${hero}: ${choices.length} ${level} perk(s) listed, expected 2`);
}

fs.mkdirSync('public/data', { recursive: true });
for (const { mode } of kFormats) {
  const ranks = {};
  const rankOf = r => (ranks[r.rank] ??= { heroes: {}, maps: {}, modes: {}, matchups: {}, synergies: {} });
  const mine = rows => rows.filter(r => r.mode === mode);

  for (const r of mine(out.heroes)) rankOf(r).heroes[r.hero] = { win: r.win_rate_pct, pick: r.pick_rate_pct };
  for (const r of mine(out.maps)) (rankOf(r).maps[r.map] ??= {})[r.hero] = r.map_points;
  for (const r of mine(out.matchups)) (rankOf(r).matchups[r.hero] ??= {})[r.enemy] = r.matchup_points;
  for (const r of mine(out.synergies)) (rankOf(r).synergies[r.hero] ??= {})[r.ally] = r.synergy_points;
  for (const r of mine(out.bans)) ((rankOf(r).bans ??= {})[r.map] ??= {})[r.hero] = r.ban_rate_pct;

  for (const { heroes, maps, modes } of Object.values(ranks)) for (const mapMode of kMapModes) {
    const inMode = Object.keys(maps).filter(map => mapModes[map] === mapMode);
    modes[mapMode] = Object.fromEntries(Object.keys(heroes).map(hero =>
      [hero, round(mean(inMode.map(map => maps[map][hero])))]));
  }

  const file = `public/data/baseline-${mode.toLowerCase()}.json`;
  fs.writeFileSync(file, JSON.stringify({ traits, perks, mapFeatures, mapModes, ranks }));
  console.log(`${file}: ${Math.round(fs.statSync(file).size / 1024)} KB`);
}
