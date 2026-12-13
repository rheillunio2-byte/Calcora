import { useEffect, useState } from 'react'

// useState that mirrors its value into localStorage. Invalid or unavailable storage falls back to the default.
export function usePersistentState(key, initial, isValid = () => true) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) { const parsed = JSON.parse(raw); if (isValid(parsed)) return parsed }
    } catch { /* ignore corrupted or unavailable storage */ }
    return typeof initial === 'function' ? initial() : initial
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked */ } }, [key, value])
  return [value, setValue]
}
