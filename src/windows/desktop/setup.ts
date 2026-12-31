import { loadBaseline } from "../../features/advice/baseline";
import type { ImportResult } from "../../features/career-import/career-import";
import { seasonName } from "../../features/career-import/career-import";
import { clearImport, sendImportCommand } from "../../features/career-import/career-state";
import {
  careerError, deleteProfile, kLadders, kRanks, loadProfile, Profile, sameCareer, saveProfile, withImport
} from "../../features/profile/profile";
import { fillRanks, shownRanks } from "./rank-check";

const kRoles = ['Tank', 'Damage', 'Support'];

interface Row {
  hero: string;
  element: HTMLElement;
  played: HTMLInputElement;
  games: HTMLInputElement;
  wins: HTMLInputElement;
  // An import showed this hero without a win
  isZero: boolean;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const home = byId('home');
const form = byId<HTMLFormElement>('setup');
const ranks = new Map<string, HTMLSelectElement>();
const error = byId('setupError');
let rows: Row[] = [];
// From the import being checked, so that they're saved with it
let importedHours: ImportResult['hours'] = {};
let importedStats: ImportResult['stats'] = {};
let importedRanks: ImportResult['ranks'] = {};

export function showSetup(open: boolean) {
  byId('import').hidden = true;
  home.hidden = open;
  form.hidden = !open;
  byId(open ? 'setupTitle' : 'editSetup').focus();
}

function showSummary() {
  const profile = loadProfile();
  const count = profile ? profile.heroes.length : 0;

  byId('deleteSetup').hidden = !profile;
  byId('editSetup').textContent = profile ? 'Change' : 'Set up';
  byId('setupSummary').textContent = profile
    ? `${profile.format}. Ranks: ${
      Object.entries(profile.ranks).map(([ladder, rank]) => `${ladder} ${rank}`).join(', ') || 'not set'
    }. ` +
      `Heroes: ${count}, with ranked stats: ${Object.values(profile.career).filter(({ games }) => games).length}.`
    : 'Not done yet. It takes about a minute.';
}

function numberInput(hero: string, label: string) {
  const input = document.createElement('input');

  input.inputMode = 'numeric';
  input.placeholder = label;
  input.maxLength = 5;
  input.setAttribute('aria-label', `${hero} ranked ${label.toLowerCase()}`);

  return input;
}

function heroRow(hero: string): Row {
  const element = document.createElement('div');
  const label = document.createElement('label');
  const played = document.createElement('input');
  const row = {
    hero, element, played, games: numberInput(hero, 'Games'), wins: numberInput(hero, 'Wins'),
    isZero: false
  };

  played.type = 'checkbox';
  played.addEventListener('change', () => showNumbers(row));
  label.append(played, ` ${hero}`);
  element.append(label, row.games, row.wins);

  return row;
}

const showNumbers = ({ played, games, wins }: Row) => {
  games.hidden = wins.hidden = !played.checked;
};

// While checking an import, only the heroes with something to check are listed
function fill(profile: Profile | null, toCheck?: string[]) {
  error.textContent = '';
  byId('setupTitle').textContent = 'Tell us how you play';
  byId('importNote').hidden = !toCheck;
  byId('statsCheck').hidden = !toCheck || !Object.keys(importedStats).length;
  byId('heroesHelp').hidden = !!toCheck;
  byId('skipSetup').textContent = profile ? 'Cancel' : 'Skip for now';
  fillRanks(toCheck ? importedRanks : {}, profile?.seasonRanks);
  ranks.forEach((select, ladder) => {
    select.value = profile && profile.ranks[ladder] || '';
  });
  form.querySelectorAll<HTMLInputElement>('[name=format]').forEach(option => {
    option.checked = option.value === (profile ? profile.format : '5v5');
  });
  rows.forEach(row => {
    const totals = profile && profile.career[row.hero];

    row.played.checked = !!profile && profile.heroes.includes(row.hero);
    row.isZero = !!totals && !totals.games;
    row.games.value = totals ? String(totals.games) : '';
    row.wins.value = totals ? String(totals.wins) : '';
    row.element.hidden = !!toCheck && !toCheck.includes(row.hero);
    showNumbers(row);
  });
}

function save() {
  const played = rows.filter(row => row.played.checked);
  const saved = loadProfile();
  const profile: Profile = {
    format: form.querySelector<HTMLInputElement>('[name=format]:checked').value as Profile['format'],
    ranks: {},
    heroes: played.map(row => row.hero),
    career: {},
    savedAt: Date.now()
  };

  ranks.forEach((select, ladder) => {
    if (select.value) {
      profile.ranks[ladder] = select.value;
    }
  });

  rows.filter(row => row.isZero).forEach(({ hero }) => {
    profile.career[hero] = { games: 0, wins: 0 };
  });

  for (const { hero, games, wins } of played) {
    const typed = [games.value.trim(), wins.value.trim()] as const;
    const problem = careerError(...typed);

    if (problem) {
      error.textContent = `${hero}: ${problem}.`;
      games.focus();
      return;
    }
    if (Number(typed[0])) {
      profile.career[hero] = { games: Number(typed[0]), wins: Number(typed[1]) };
    }
  }

  // Changing only a rank or a hero doesn't bring the totals up to date
  if (saved && byId('importNote').hidden && sameCareer(saved.career, profile.career)) {
    profile.savedAt = saved.savedAt;
  }

  if (saved && saved.hours) {
    profile.hours = saved.hours;
    profile.hoursAt = saved.hoursAt ?? saved.savedAt;
  }
  if (Object.keys(importedHours).length && !byId('importNote').hidden) {
    profile.hours = importedHours;
    profile.hoursAt = Date.now();
  }
  if (saved && saved.stats) {
    profile.stats = saved.stats;
    profile.statsAt = saved.statsAt;
  }
  if (Object.keys(importedStats).length && !byId('importNote').hidden) {
    profile.stats = importedStats;
    profile.statsAt = Date.now();
  }


  const seasonRanks = shownRanks();

  if (Object.keys(seasonRanks).length) {
    profile.seasonRanks = seasonRanks;
  }

  close(profile);
}

function close(profile: Profile) {
  try {
    saveProfile(profile);
  } catch (e) {
    error.textContent = `Could not save: ${e.message}`;
    return;
  }
  showSummary();
  showSetup(false);
}

function askToDelete(ask: boolean) {
  byId('confirmDelete').hidden = !ask;
  byId('deleteSetup').hidden = ask;
  byId(ask ? 'deleteText' : 'deleteSetup').focus();
}

function deleteAll() {
  sendImportCommand('stop');
  clearImport();
  deleteProfile();
  importedHours = {};
  importedStats = {};
  importedRanks = {};
  askToDelete(false);
  showSummary();
  byId('setupSummary').textContent = 'Deleted. Set up again or import your stats whenever you like.';
  byId('editSetup').focus();
}

const kShownStats = [
  'Eliminations', 'Deaths', 'Final Blows', 'Hero Damage Done', 'Healing Done', 'Assists', 'Weapon Accuracy'
];

// Everything read from the hero pages that can be checked against the game
function fillStats() {
  const row = (tag: string, texts: string[]) => {
    const element = document.createElement('tr');

    element.append(...texts.map(text => {
      const cell = document.createElement(tag);

      cell.textContent = text;

      return cell;
    }));

    return element;
  };

  byId('statsTable').textContent = '';
  byId('statsTable').append(row('th', ['Hero', 'Season', 'Won', 'Lost', ...kShownStats]));
  Object.keys(importedStats).forEach(hero => Object.keys(importedStats[hero]).forEach(season => {
    const { won, lost, averages } = importedStats[hero][season];

    byId('statsTable').append(row('td', [
      hero, seasonName(season), String(won), String(lost), ...kShownStats.map(name => name in averages
        ? averages[name].toLocaleString('en-US') + (name === 'Weapon Accuracy' ? '%' : '') : '–')
    ]));
  }));
}

// Shows the imported numbers for the player to correct. Only saving uses them.
export function checkImport(result: ImportResult) {
  importedHours = result.hours;
  importedStats = result.stats;
  // An import from before an update has none
  importedRanks = result.ranks || {};
  fillStats();
  const count = Object.keys(result.career).length;
  const hours = Object.keys(result.hours).length;
  const note = byId('importNote');

  fill(withImport(loadProfile(), result.career, result.zeros, result.hours), [...Object.keys(result.career), ...result.unsure]);
  byId('setupTitle').textContent = 'Check your numbers';
  note.textContent = (count
    ? `Read ${count} heroes, ${result.hasLastSeason ? 'both seasons added together' : 'this season only'}. ` +
      `Saving replaces the totals you had for them. Correct anything that looks wrong, ` +
      `then save. Games leave out draws. Heroes without a finished hero page have games worked out from your win ` +
      `rate, so they can be one or two off. ` +
      (result.zeros.length
      ? `The other ${result.zeros.length} heroes had no wins, so any without saved numbers are kept at 0. `
      : `Some lists weren't finished, so heroes without a win aren't included. `) +
      `To change others, save and then press Change.`
    : 'No heroes with a ranked win were read. You can type them here instead.') +
    (hours ? ` Also read the all-time play time for ${hours} heroes, used only as experience.` : '') +
    (result.unsure.length ? ` Couldn't be read, so please check: ${result.unsure.join(', ')}.` : '');
  showSetup(true);
}

// Opens by itself the first time only
export async function startSetup() {
  showSummary();

  try {
    // Every format and rank lists the same heroes
    const { traits } = await loadBaseline('5v5', '');

    kLadders.forEach(ladder => {
      const label = document.createElement('label');
      const select = document.createElement('select');

      select.append(new Option('Not set', ''), ...kRanks.map(name => new Option(name, name)));
      label.append(ladder === 'Open Queue' ? '6v6 Open Queue' : ladder, select);
      ranks.set(ladder, select);
      byId('ranks').append(label);
    });
    kRoles.forEach(role => {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');

      legend.innerHTML = `${role}<span aria-hidden="true">Games</span><span aria-hidden="true">Wins</span>`;
      group.append(legend);
      Object.keys(traits).filter(hero => traits[hero].role === role).sort().forEach(hero => {
        const row = heroRow(hero);

        rows.push(row);
        group.append(row.element);
      });
      byId('heroes').append(group);
    });
  } catch (e) {
    byId('setupSummary').textContent = `Setup isn't available: ${e.message}`;
    byId('editSetup').hidden = byId('openImport').hidden = byId('deleteSetup').hidden = true;
    return;
  }

  ['editSetup', 'typeInstead'].forEach(id => byId(id).addEventListener('click', () => {
    fill(loadProfile());
    showSetup(true);
  }));
  byId('skipSetup').addEventListener('click', () => {
    // Remembers that setup was offered, and keeps earlier answers
    close(loadProfile() || { format: '5v5', ranks: {}, heroes: [], career: {}, savedAt: Date.now() });
  });
  byId('deleteSetup').addEventListener('click', () => askToDelete(true));
  byId('deleteNo').addEventListener('click', () => askToDelete(false));
  byId('deleteYes').addEventListener('click', deleteAll);
  form.addEventListener('submit', e => { e.preventDefault(); save(); });

  if (!loadProfile()) {
    fill(null);
    showSetup(true);
  }
}
