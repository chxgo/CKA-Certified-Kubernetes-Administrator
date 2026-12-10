export const storageKey = 'cka-field-guide.v1';

export function readState(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(storageKey));
    return {
      progress: saved?.progress ?? {},
      lastLab: saved?.lastLab ?? null,
      attempts: saved?.attempts ?? {},
    };
  } catch {
    return { progress: {}, lastLab: null, attempts: {} };
  }
}

export function attemptMode(attempt, now = Date.now()) {
  if (!attempt) return 'ready';
  return attempt.finished || now >= attempt.deadline ? 'review' : 'active';
}

export function matchingLabs(labs, filters, progress) {
  const query = filters.search.trim().toLowerCase();
  return labs.filter((lab) =>
    (!query || [lab.id, lab.title, lab.domain, lab.description].join(' ').toLowerCase().includes(query)) &&
    (!filters.domain || lab.domain === filters.domain) &&
    (!filters.time || (filters.time === 'unknown' ? lab.minutes == null : lab.minutes <= Number(filters.time))) &&
    (!filters.environment || lab.environment === filters.environment) &&
    (!filters.status || (progress[lab.id] ?? 'not-started') === filters.status));
}
