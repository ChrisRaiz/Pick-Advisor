import type { Emblem, SeasonEmblems } from "../../features/career-import/emblems";
import { rankText, sameEmblem, tierOf } from "../../features/career-import/emblems";
import {
  inSeasonOrder, kRankNames, kRankRoles, kTiers, mergeRanks, RankHistory, seasonLabel, SeasonRanks
} from "../../features/profile/ranks";

const byId = (id: string) => document.getElementById(id);

interface Cell {
  season: string;
  role: string;
  column: 'final' | 'high';
  select: HTMLSelectElement;
}

let cells: Cell[] = [];

function row(tag: string, contents: (string | Node)[]) {
  const element = document.createElement('tr');

  element.append(...contents.map(content => {
    const cell = document.createElement(tag);

    cell.append(content);

    return cell;
  }));

  return element;
}

function rankSelect(label: string, rank: string | undefined, unnamed?: Emblem) {
  const select = document.createElement('select');

  select.setAttribute('aria-label', label);
  select.append(
    new Option(unnamed ? `? ${unnamed.division}` : 'Not ranked', ''),
    ...kRankNames.map(name => new Option(name, name)).reverse()
  );
  select.value = rank || '';

  return select;
}

// Asks for the name of each emblem the app doesn't know, once
function askNames(unnamed: { cell: Cell, emblem: Emblem }[]) {
  const groups: { cell: Cell, emblem: Emblem }[][] = [];

  unnamed.forEach(item => {
    const group = groups.find(([first]) => sameEmblem(first.emblem.colour, item.emblem.colour));

    if (group) {
      group.push(item);
    } else {
      groups.push([item]);
    }
  });

  byId('emblems').textContent = '';
  byId('emblems').append(...groups.map(group => {
    const label = document.createElement('label');
    const swatch = document.createElement('span');
    const select = document.createElement('select');
    const [{ cell, emblem }] = group;

    swatch.style.backgroundColor = `rgb(${emblem.colour})`;
    select.append(new Option('Choose its name', ''), ...kTiers.map(tier => new Option(tier, tier)));
    select.addEventListener('change', () => group.forEach(item => {
      item.cell.select.value = select.value && `${select.value} ${item.emblem.division}`;
    }));
    label.append(swatch, `${cell.role}, ${seasonLabel(cell.season)}`, select);

    return label;
  }));
  byId('emblemHelp').hidden = !groups.length;
}

// Shows the saved ranks with the ones just read in their place, for the player to correct
export function fillRanks(read: Record<string, SeasonEmblems>, saved?: RankHistory) {
  const named: RankHistory = {};
  const unnamed: { cell: Cell, emblem: Emblem }[] = [];

  Object.entries(read).forEach(([season, roles]) => {
    named[season] = {};
    Object.entries(roles).forEach(([role, { final, high }]) => {
      named[season][role] = { final: final && rankText(final), high: high && rankText(high) };
    });
  });

  const all = mergeRanks(saved, named);

  cells = [];
  byId('rankTable').textContent = '';
  byId('rankTable').append(row('th', ['Season', ...kRankRoles.flatMap(role => [role, `${role} high`])]));
  Object.keys(all).sort(inSeasonOrder).reverse().forEach(season => {
    byId('rankTable').append(row('td', [seasonLabel(season), ...kRankRoles.flatMap(role =>
      (['final', 'high'] as const).map(column => {
        const emblem = read[season]?.[role]?.[column];
        const isUnnamed = !!emblem && !tierOf(emblem.colour);
        const select = rankSelect(
          `${role} ${column === 'high' ? 'season high' : 'rank'}, ${seasonLabel(season)}`,
          all[season][role]?.[column], isUnnamed ? emblem : undefined
        );
        const cell = { season, role, column, select };

        cells.push(cell);

        if (isUnnamed) {
          unnamed.push({ cell, emblem });
        }

        return select;
      }))]));
  });
  askNames(unnamed);
  byId('rankCheck').hidden = !cells.length;
}

// What the table says now
export function shownRanks(): RankHistory {
  const history: RankHistory = {};

  cells.filter(({ select }) => select.value).forEach(({ season, role, column, select }) => {
    const ranks: SeasonRanks = history[season] = history[season] || {};

    ranks[role] = { ...ranks[role], [column]: select.value };
  });

  return history;
}
