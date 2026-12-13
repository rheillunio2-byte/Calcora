import { useCallback, useEffect, useState } from 'react'
import { loadHistory, saveHistory, makeEntry, MAX_HISTORY } from '../utils/history.js'

export function useHistory() {
  const [items, setItems] = useState(() => loadHistory())
  useEffect(() => { saveHistory(items) }, [items])
  const add = useCallback((kind, expr, result) => setItems((h) => {
    if (h[0] && h[0].expr === expr && h[0].result === result && h[0].kind === kind) return h // ignore accidental duplicates
    return [makeEntry(kind, expr, result), ...h].slice(0, MAX_HISTORY)
  }), [])
  const remove = useCallback((id) => setItems((h) => h.filter((e) => e.id !== id)), [])
  const clear = useCallback(() => setItems([]), [])
  return { items, add, remove, clear }
}

export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true }
  } catch { /* fall through to legacy path */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select()
    const ok = document.execCommand('copy'); ta.remove(); return ok
  } catch { return false }
}
