import { loadBaseline } from "../baseline";
import { careerError, kLadders, kRanks, loadProfile, Profile, saveProfile } from "../profile";

const kRoles = ['Tank', 'Damage', 'Support'];

interface Row {
  hero: string;
  played: HTMLInputElement;
  games: HTMLInputElement;
  wins: HTMLInputElement;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const home = byId('home');
const form = byId<HTMLFormElement>('setup');
const ranks = new Map<string, HTMLSelectElement>();
const error = byId('setupError');
let rows: Row[] = [];

function showSetup(open: boolean) {
  home.hidden = open;
  form.hidden = !open;
  byId(open ? 'setupTitle' : 'editSetup').focus();
}

function showSummary() {
  const profile = loadProfile();
  const count = profile ? profile.heroes.length : 0;

  byId('editSetup').textContent = profile ? 'Change' : 'Set up';
  byId('setupSummary').textContent = profile
    ? `${profile.format}. Ranks: ${
      Object.entries(profile.ranks).map(([ladder, rank]) => `${ladder} ${rank}`).join(', ') || 'not set'
    }. ` +
      `Heroes: ${count}, with ranked stats: ${Object.keys(profile.career).length}.`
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

function heroRow(hero: string): { row: Row, element: HTMLElement } {
  const element = document.createElement('div');
  const label = document.createElement('label');
  const played = document.createElement('input');
  const row = {
    hero, played, games: numberInput(hero, 'Games'), wins: numberInput(hero, 'Wins')
  };

  played.type = 'checkbox';
  played.addEventListener('change', () => showNumbers(row));
  label.append(played, ` ${hero}`);
  element.append(label, row.games, row.wins);

  return { row, element };
}

const showNumbers = ({ played, games, wins }: Row) => {
  games.hidden = wins.hidden = !played.checked;
};

function fill(profile: Profile | null) {
  error.textContent = '';
  byId('skipSetup').textContent = profile ? 'Cancel' : 'Skip for now';
  ranks.forEach((select, ladder) => {
    select.value = profile && profile.ranks[ladder] || '';
  });
  form.querySelectorAll<HTMLInputElement>('[name=format]').forEach(option => {
    option.checked = option.value === (profile ? profile.format : '5v5');
  });
  rows.forEach(row => {
    const totals = profile && profile.career[row.hero];

    row.played.checked = !!profile && profile.heroes.includes(row.hero);
    row.games.value = totals ? String(totals.games) : '';
    row.wins.value = totals ? String(totals.wins) : '';
    showNumbers(row);
  });
}

function save() {
  const played = rows.filter(row => row.played.checked);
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
        const { row, element } = heroRow(hero);

        rows.push(row);
        group.append(element);
      });
      byId('heroes').append(group);
    });
  } catch (e) {
    byId('setupSummary').textContent = `Setup isn't available: ${e.message}`;
    byId('editSetup').hidden = true;
    return;
  }

  byId('editSetup').addEventListener('click', () => { fill(loadProfile()); showSetup(true); });
  byId('skipSetup').addEventListener('click', () => {
    // Remembers that setup was offered, and keeps earlier answers
    close(loadProfile() || { format: '5v5', ranks: {}, heroes: [], career: {}, savedAt: Date.now() });
  });
  form.addEventListener('submit', e => { e.preventDefault(); save(); });

  if (!loadProfile()) {
    fill(null);
    showSetup(true);
  }
}
