// The IDs the game reports for each map, including its stages and seasonal versions.
// Neon Junction and Grímsvötn aren't in Overwolf's list yet.
const kMapIds: Record<string, number[]> = {
  'Aatlis': [3893],
  'Antarctic Peninsula': [3314, 4310],
  'Blizzard World': [1886, 2651],
  'Busan': [2018, 2682, 2694, 3292, 5000],
  'Circuit Royal': [2087],
  'Colosseo': [2868, 4791],
  'Dorado': [707],
  'Eichenwalde': [1677, 2036],
  'Esperança': [3411, 4784],
  'Havana': [2628],
  'Hollywood': [687, 1707],
  'Ilios': [1645, 1850, 1853, 1854, 4731],
  'Junkertown': [1878],
  "King's Row": [212, 1713],
  'Lijiang Tower': [1634, 1719, 1809, 1810, 1818, 1860, 1861, 1862, 5195],
  'Midtown': [2892],
  'Nepal': [1207, 1815, 1846, 1848, 2045, 4849],
  'New Junk City': [3603],
  'New Queen Street': [2795],
  'Numbani': [468],
  'Oasis': [1694, 1866, 1868, 1869, 4735],
  'Paraíso': [2360],
  'Rialto': [2161],
  'Route 66': [1467],
  'Runasapi': [3762],
  'Samoa': [3776, 4949],
  'Shambali Monastery': [3205],
  'Suravasa': [3390],
  'Watchpoint: Gibraltar': [388, 4622]
};

// Imported matches have the name instead
export function mapName(id: string | number): string | undefined {
  return Object.keys(kMapIds).find(name => kMapIds[name].includes(Number(id))) ||
    (Number.isNaN(Number(id)) && id ? String(id) : undefined);
}
