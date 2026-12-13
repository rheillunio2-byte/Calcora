// Calculation history stored in localStorage. Corrupted or outdated data is discarded safely.
export const HISTORY_KEY = 'calcora.history.v2'
export const MAX_HISTORY = 200

const valid = (e) => e && typeof e === 'object' && typeof e.expr === 'string' && typeof e.result === 'string' && Number.isFinite(e.time)

export function loadHistory(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(HISTORY_KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    if (!data || data.version !== 2 || !Array.isArray(data.items)) return []
    return data.items.filter(valid).slice(0, MAX_HISTORY).map((e) => ({ id: String(e.id ?? e.time), kind: e.kind === 'solver' ? 'solver' : 'calculator', expr: e.expr, result: e.result, time: e.time }))
  } catch { return [] }
}

export function saveHistory(items, storage = globalThis.localStorage) {
  try { storage?.setItem(HISTORY_KEY, JSON.stringify({ version: 2, items: items.slice(0, MAX_HISTORY) })); return true } catch { return false }
}

export function makeEntry(kind, expr, result, now = Date.now()) {
  return { id: `${now}-${Math.random().toString(36).slice(2, 7)}`, kind, expr, result, time: now }
}

export function filterHistory(items, query, kind = 'all') {
  const q = String(query || '').trim().toLowerCase()
  return items.filter((e) => (kind === 'all' || e.kind === kind) && (!q || e.expr.toLowerCase().includes(q) || e.result.toLowerCase().includes(q)))
}

export function formatTime(ms, now = new Date()) {
  const d = new Date(ms)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' })}, ${time}`
}
