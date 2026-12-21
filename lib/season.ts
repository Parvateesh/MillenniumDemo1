// Seasonal themes for the website, switched on by date (Central time).
// Add a line to change dates or add another season; nothing else needs editing.
const SEASONS: { name: 'christmas'; from: string; to: string }[] = [
  { name: 'christmas', from: '12-01', to: '12-31' }, // every year, Dec 1 – Dec 31
];

export type Season = 'christmas' | null;

function todayMonthDay(): string {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', month: '2-digit', day: '2-digit' }).format(new Date());
  return d; // "MM-DD"
}

/** Browser only. Preview override for testing: add ?season=christmas or ?season=off to the URL. */
export function currentSeason(): Season {
  if (typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search).get('season');
    if (q === 'off') return null;
    if (q === 'christmas') return 'christmas';
  }
  const md = todayMonthDay();
  return SEASONS.find((s) => md >= s.from && md <= s.to)?.name ?? null;
}
