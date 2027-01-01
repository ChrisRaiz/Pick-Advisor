export interface LogEntry {
  // Milliseconds since the match started
  t: number;
  name: string;
  value: any;
}

export interface MatchRecord {
  startedAt: number;
  // null when the game or app closed before the match ended
  endedAt: number | null;
  // Read from the match history in the game, so nothing is known about the other players
  isImported?: boolean;
  entries: LogEntry[];
}

const kOutcomes = ['match_outcome', 'round_outcome', 'final_score'];
// Read from the screen before a match, so they belong to the next match only
const kBeforeMatch = ['map_options', 'bans'];
const kIgnoredInfo = ['battle_tag', 'gep_internal'];

const isRoster = (name: string) => name.startsWith('roster_');

const heroOf = (player: any) => player && `${player.hero_id}|${player.hero_name}`;

function parse(value: any): any {
  if (typeof value !== 'string' || !/^[{[]/.test(value)) {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch (e) {
    return value;
  }
}

// Turns live game data into one raw timeline per match. The timeline is kept raw so that
// anything derived from it can be recalculated for matches that were already recorded.
export class MatchRecorder {
  private _save: (match: MatchRecord) => void;
  private _known = new Map<string, any>();
  private _match: MatchRecord | null = null;
  // Each player's newest stats, until a hero change or a save makes them worth keeping
  private _latestStats = new Map<string, LogEntry>();

  constructor(save: (match: MatchRecord) => void) {
    this._save = save;
  }

  public info(info: any, now: number) {
    for (const category of Object.values<any>(info || {})) {
      for (const [name, value] of Object.entries<any>(category || {})) {
        if (!kIgnoredInfo.includes(name)) {
          this.update(name, value, now);
        }
      }
    }
  }

  public event(name: string, data: any, now: number) {
    if (name === 'match_start') {
      this.stop();
      this.begin(now);
    } else if (this.isActive()) {
      this.add(name, parse(data), now);

      if (name === 'match_end') {
        this._match.endedAt = now;
        this.forgetPlayers();
      }

      if (name === 'match_end' || name === 'round_end') {
        this.save();
      }
    }
  }

  // What's going on right now: the running or last match, or the vote for the next one. Null before the first.
  public live(): MatchRecord | null {
    // These are forgotten once a match begins, so having them means a newer vote
    const hasVote = !this.isActive() && this._known.has('map_options');

    return hasVote
      ? { startedAt: 0, endedAt: null, entries: kBeforeMatch.map(name => ({ t: 0, name, value: this._known.get(name) })) }
      : this._match;
  }

  // Call when the game closes
  public stop() {
    if (this.isActive()) {
      this.save();
    }

    this._match = null;
    this._latestStats.clear();
  }

  private isActive() {
    return this._match !== null && this._match.endedAt === null;
  }

  private begin(now: number) {
    kOutcomes.forEach(name => this._known.delete(name));
    this._match = { startedAt: now, endedAt: null, entries: [] };
    this._known.forEach((value, name) => this.add(name, value, now));
    kBeforeMatch.forEach(name => this._known.delete(name));
  }

  private update(name: string, rawValue: any, now: number) {
    const value = parse(rawValue);

    if (isRoster(name) && value) {
      delete value.battlenet_tag;
    }

    const previous = this._known.get(name);

    if (JSON.stringify(previous) === JSON.stringify(value)) {
      return;
    }

    this._known.set(name, value);

    if (this.isActive()) {
      if (isRoster(name) && previous && heroOf(previous) === heroOf(value)) {
        this._latestStats.set(name, { t: now - this._match.startedAt, name, value });
        return;
      }

      this.keepLatestStats(name);
      this.add(name, value, now);
    } else if (this._match && kOutcomes.includes(name)) {
      // The outcome can arrive after match_end
      this.add(name, value, now);
      this.save();
    }
  }

  private add(name: string, value: any, now: number) {
    this._match.entries.push({ t: now - this._match.startedAt, name, value });
  }

  private keepLatestStats(name: string) {
    if (this._latestStats.has(name)) {
      this._match.entries.push(this._latestStats.get(name));
      this._latestStats.delete(name);
    }
  }

  private forgetPlayers() {
    Array.from(this._known.keys()).filter(isRoster).forEach(name => this._known.delete(name));
  }

  private save() {
    this._save({
      ...this._match,
      entries: [...this._match.entries, ...Array.from(this._latestStats.values())]
        .sort((a, b) => a.t - b.t)
    });
  }
}
