/** Small display helpers shared by more than one page. */

/**
 * SQLite gives us '2026-09-02 14:31:07' in UTC. Turn that into '2 Sep 2026'
 * without pulling in a date library.
 */
export function formatDate(value) {
  if (!value) return ''
  const parsed = new Date(`${String(value).replace(' ', 'T')}Z`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

/** Reads a cart or order line's colours, falling back to the stock colourway. */
export function lineColors(item, fallback = {}) {
  return {
    upper: item.colorway?.upper || item.upper_color || fallback.upper || '#f4f4f5',
    accent: item.colorway?.accent || item.accent_color || fallback.accent || '#111111',
    sole: item.colorway?.sole || item.sole_color || fallback.sole || '#ffffff',
  }
}
