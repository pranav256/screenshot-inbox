export function matches(item, query, starredOnly = false) {
  if (starredOnly && !item.starred) return false;
  const needle = query.trim().toLocaleLowerCase();
  return !needle || [item.name, item.note, item.alt, ...(item.tags ?? [])].join(' ').toLocaleLowerCase().includes(needle);
}

export function formatSize(bytes) {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1_000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function safeTags(value) {
  return [...new Set(value.split(',').map((tag) => tag.trim().replace(/^#/, '').slice(0, 30)).filter(Boolean))].slice(0, 12);
}

export async function saveWithFeedback(action, onError) {
  try { await action(); return true; }
  catch (error) { onError(error); return false; }
}
