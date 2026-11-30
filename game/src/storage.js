// Best-result memory: the longest survival and any dawn victory, kept in
// localStorage. The game never depends on it; failures are ignored.

const KEY = 'thornlight-vale-best';

export function loadBest() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveResult(result) {
  try {
    const best = loadBest() ?? { days: 0, won: false, kills: 0 };
    const next = {
      days: Math.max(best.days ?? 0, result.days),
      won: Boolean(best.won || result.won),
      kills: Math.max(best.kills ?? 0, result.kills),
    };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export function bestText() {
  const best = loadBest();
  if (!best) return '';
  if (best.won) return 'Best: beacon lit — you escaped the vale.';
  return `Best: survived to day ${best.days}.`;
}
