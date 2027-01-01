const plain = (text: string) =>
  text.normalize('NFD').replace(/[^a-z0-9]/gi, '').toUpperCase();

const namesSeen = new Map<string, string>();

// Names are the same few heroes and maps every time
function plainName(name: string): string {
  if (!namesSeen.has(name)) {
    namesSeen.set(name, plain(name));
  }

  return namesSeen.get(name);
}

// The fewest wrong letters between the name and any part of the text
function wrongLetters(name: string, text: string): number {
  let row = new Array(text.length + 1).fill(0);

  for (let i = 1; i <= name.length; i++) {
    const next = [i];

    for (let j = 1; j <= text.length; j++) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (name[i - 1] === text[j - 1] ? 0 : 1)
      );
    }

    row = next;
  }

  return Math.min(...row);
}

// Rows are evenly spaced, so the places most of them agree on correct the ones that are off
export function alignRows(middles: number[], pitch: number): number[] {
  const offset = (a: number, b: number) => a - b - Math.round((a - b) / pitch) * pitch;
  let near: number[] = [];

  middles.forEach(middle => {
    const agreeing = middles.map(other => offset(other, middle)).filter(by => Math.abs(by) < 4);

    if (agreeing.length > near.length) {
      near = agreeing.map(by => middle + by);
    }
  });

  const start = near.reduce((sum, middle) => sum + middle, 0) / near.length;

  return middles.map(middle => middle - offset(middle, start));
}

// Finds which of the names a piece of screen text shows. One wrong letter in four is
// forgiven, so names of three letters have to be exact.
export function closestName(text: string, names: string[]): string | undefined {
  const lines = text.split('\n').map(plain);
  // No other name can fit better, and names in recordings are nearly always exact
  const exact = lines.length === 1 && lines[0] && names.find(name => plainName(name) === lines[0]);

  if (exact) {
    return exact;
  }

  let best: string | undefined;
  let bestScore = 0;

  for (const name of names) {
    const letters = plainName(name);
    const wrong = Math.min(...lines.map(line => wrongLetters(letters, line)));
    const score = letters.length - wrong * 2;

    if (wrong <= Math.floor(letters.length / 4) && score > bestScore) {
      best = name;
      bestScore = score;
    }
  }

  return best;
}

// The bans once every slot shows a hero or is empty, otherwise null. An empty slot shows a symbol
// that reads as one or two letters, and every hero name is longer than that.
export function bansFrom(found: (string | undefined)[], texts: string[]): string[] | null {
  const bans = found.filter(name => name);

  return bans.length && found.every((name, i) => name || plain(texts[i]).length < 3) ? bans : null;
}

export type Score = [ours: number, theirs: number];

// A misread digit usually contradicts the result the game reported
export function scoreFits([ours, theirs]: Score, outcome: string): boolean {
  return outcome === 'victory' ? ours > theirs
    : outcome === 'defeat' ? ours < theirs
    : ours === theirs;
}
