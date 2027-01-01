import { useState } from 'react';
import type { FormEvent } from 'react';
import { Backdrop } from '../../components/backdrop';
import { Button } from '../../components/button';
import { Card } from '../../components/card';
import { DataTable } from '../../components/data-table';
import { HeroTile } from '../../components/hero-tile';
import { PageTitle } from '../../components/page-title';
import { Picture } from '../../components/picture';
import { RoleIcon } from '../../components/role-icon';
import { seasonName } from '../../features/career-import/career-import';
import type { ImportResult } from '../../features/career-import/career-import';
import { kLadders, loadProfile, saveProfile, withImport } from '../../features/profile/profile';
import type { Profile } from '../../features/profile/profile';
import { formFrom, profileFrom } from '../../features/profile/profile-form';
import { kRankNames, kRankRoles, kTiers, withoutGaps } from '../../features/profile/ranks';
import { rankEmblem } from '../../lib/art';
import { cn } from '../../lib/cn';
import { RankCheck, ranksToCheck, withRank } from './rank-check';

// Everything read from the hero pages that can be checked against the game
const kShownStats = ['Eliminations', 'Deaths', 'Final Blows', 'Hero Damage Done', 'Healing Done', 'Assists', 'Weapon Accuracy'];
const kFormats = { '5v5': '5v5 Role Queue', '6v6': '6v6 Open Queue' };

function importNote({ career, hours, zeros, unsure, hasLastSeason }: ImportResult): string {
  const count = Object.keys(career).length;
  const played = Object.keys(hours).length;

  return (count
    ? `Read ${count} heroes, ${hasLastSeason ? 'both seasons added together' : 'this season only'}. ` +
      'Saving replaces the totals you had for them. Correct anything that looks wrong, then save. Games leave out ' +
      'draws. Heroes without a finished hero page have games worked out from your win rate, so they can be one or two off. ' +
      (zeros.length
        ? `The other ${zeros.length} heroes had no wins, so any without saved numbers are kept at 0. `
        : `Some lists weren't finished, so heroes without a win aren't included. `) +
      'To change others, save and then open Setup.'
    : 'No heroes with a ranked win were read. You can type them here instead.') +
    (played ? ` Also read the all-time play time for ${played} heroes, used only as experience.` : '') +
    (unsure.length ? ` Couldn't be read, so please check: ${unsure.join(', ')}.` : '');
}

const Averages = ({ stats }: Pick<ImportResult, 'stats'>) => (
  <Card title="Averages from your hero pages" note="Per 10 minutes. Saved with your stats, but not used for advice until recorded matches show that they help.">
    <details>
      <summary className="text-[15px] font-semibold">Show every number</summary>
      <DataTable
        textColumns={2} head={['Hero', 'Season', 'Won', 'Lost', ...kShownStats]}
        rows={Object.keys(stats).flatMap(hero => Object.entries(stats[hero]).map(([season, { won, lost, averages }]) => [
          hero, seasonName(season), won, lost, ...kShownStats.map(name => name in averages
            ? averages[name].toLocaleString('en-US') + (name === 'Weapon Accuracy' ? '%' : '') : '–')
        ]))}
      />
    </details>
  </Card>
);

// The setup questions. After an import they're filled with what was read, and list only what there is to check.
export function SetupPage({ profile, roles, read, onClosed }: {
  profile: Profile | null, roles: Record<string, string>, read: ImportResult | null, onClosed: () => void
}) {
  const names = Object.keys(roles);
  const [form, setForm] = useState(() =>
    formFrom(read ? withImport(profile, read.career, read.zeros, read.hours) : profile, names));
  // An import from before an update has no ranks
  const [ranks, setRanks] = useState(() => ranksToCheck(read?.ranks || {}, profile?.seasonRanks));
  // With only this season's ranks there's nothing to add to the list below
  const [hasSeasons] = useState(() => Object.keys(read?.ranks || {}).length > 0 || Object.keys(ranks).some(season => season !== 'current'));
  const [error, setError] = useState('');
  const shown = read ? [...Object.keys(read.career), ...read.unsure] : names;
  const change = (hero: string, part: Partial<typeof form.heroes[string]>) =>
    setForm({ ...form, heroes: { ...form.heroes, [hero]: { ...form.heroes[hero], ...part } } });

  // This season's rank is the same one in both lists. Open Queue has no seasons.
  const rankIn = (ladder: string) => ranks.current?.[ladder]?.final || form.ranks[ladder] || '';
  const setRank = (ladder: string, rank: string) => {
    const isOpen = ladder === 'Open Queue';

    setForm({ ...form, ranks: { ...form.ranks, [ladder]: isOpen ? rank : '' } });

    if (!isOpen) {
      setRanks(withRank(ranks, { season: 'current', role: ladder, column: 'final' }, rank));
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const result = profileFrom(form, {
      saved: loadProfile(), imported: read ? { hours: read.hours, stats: read.stats } : undefined,
      seasonRanks: withoutGaps(ranks), now: Date.now()
    });

    if ('problem' in result) {
      setError(`${result.hero}: ${result.problem}.`);
      document.getElementById(`games ${result.hero}`)?.focus();
      return;
    }

    try {
      saveProfile(result.profile);
      onClosed();
    } catch (problem) {
      setError(`Could not save: ${problem.message}`);
    }
  };

  return (
    <form noValidate onSubmit={save} className="flex h-full flex-col">
      <div className="weave relative min-h-0 flex-1 overflow-y-auto px-8 py-7">
        <Backdrop map="King's Row" isDim />
        <div className="relative mx-auto flex max-w-[1360px] flex-col gap-5">
          <PageTitle
            note={read ? importNote(read) : "Everything here is optional and helps the advice fit you sooner. It's saved only on this PC and isn't sent anywhere."}
          >
            {read ? 'Check your numbers' : 'How you play'}
          </PageTitle>
          {read && Object.keys(read.stats).length > 0 && <Averages stats={read.stats} />}
          {hasSeasons && (
            <Card title="Your rank through the seasons"><RankCheck read={read?.ranks || {}} ranks={ranks} onChange={setRanks} /></Card>
          )}
          <div className="grid grid-cols-[1fr_1.6fr] gap-5">
            <Card title="Mostly playing">
              <div role="radiogroup" aria-label="What do you mostly play?" className="flex gap-3">
                {(['5v5', '6v6'] as const).map(format => (
                  <label key={format} className={cn('flex flex-1 items-center gap-3 border border-line px-4 py-3 text-[15px] hover:border-muted', form.format === format && 'border-accent bg-accent/10')}>
                    <input type="radio" name="format" className="h-4 w-4 accent-accent" checked={form.format === format} onChange={() => setForm({ ...form, format })} />
                    {kFormats[format]}
                  </label>
                ))}
              </div>
            </Card>
            <Card title="Your ranks" note="1 is the highest division of a rank, and 5 the lowest.">
              <div className="grid grid-cols-4 gap-4">
                {kLadders.map(ladder => (
                  <label key={ladder} className="flex flex-col gap-2 text-sm">
                    <span className="flex h-7 items-center gap-2">
                      {ladder === 'Open Queue' ? '6v6 Open Queue' : ladder}
                      {rankIn(ladder) && <Picture src={rankEmblem(rankIn(ladder))} className="h-7" />}
                    </span>
                    <select
                      className="field" value={rankIn(ladder)}
                      onChange={({ target: { value } }) => setRank(ladder, value)}
                    >
                      <option value="">Not set</option>
                      {rankIn(ladder) && !kRankNames.includes(rankIn(ladder)) && <option>{rankIn(ladder)}</option>}
                      {[...kTiers].reverse().map(tier => (
                        <optgroup key={tier} label={tier}>
                          {[1, 2, 3, 4, 5].map(division => <option key={division}>{`${tier} ${division}`}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </Card>
          </div>
          <Card
            title="Your heroes"
            note={!read && "Tick each one you play. If you like, add its ranked games and wins for this season from your Career Profile. Early in a season, add last season's numbers to them."}
          >
            <div className="flex flex-col gap-6">
              {kRankRoles.map(role => (
                <fieldset key={role}>
                  <legend className="display mb-3 flex items-center gap-2.5 text-xl"><RoleIcon role={role} />{role}</legend>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(126px,1fr))] items-start gap-2.5">
                    {shown.filter(hero => roles[hero] === role).sort().map(hero => {
                      const { played, games, wins } = form.heroes[hero];

                      return (
                        <HeroTile key={hero} hero={hero} role={role} isOn={played} onToggle={() => change(hero, { played: !played })}>
                          {([['games', games, 'Games'], ['wins', wins, 'Wins']] as const).map(([key, value, label]) => (
                            <input
                              key={key} id={`${key} ${hero}`} className="field w-full min-w-0 px-2 placeholder:text-muted" inputMode="numeric" maxLength={5}
                              placeholder={label} title={`Ranked ${key}`} aria-label={`${hero} ranked ${key}`} value={value}
                              onChange={({ target }) => change(hero, { [key]: target.value })}
                            />
                          ))}
                        </HeroTile>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </Card>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3 bg-black/40 px-8 py-4">
        <Button type="submit">Save</Button>
        <Button look="second" onClick={onClosed}>Cancel</Button>
        <p role="alert" className="text-[15px] font-semibold text-bad">{error}</p>
      </div>
    </form>
  );
}
