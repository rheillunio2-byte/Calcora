import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../hooks/useHistory.js'

export default function CopyButton({ text, label = 'Copy', className = '', iconOnly = false }) {
  const [state, setState] = useState('idle')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  async function onClick() {
    const ok = await copyText(typeof text === 'function' ? text() : text)
    setState(ok ? 'done' : 'failed')
    clearTimeout(timer.current); timer.current = setTimeout(() => setState('idle'), 1500)
  }
  const shown = state === 'done' ? 'Copied' : state === 'failed' ? 'Copy failed' : label
  return <button type="button" className={`copy-btn ${className}`} onClick={onClick} aria-label={iconOnly ? label : undefined} title={iconOnly ? shown : undefined}>
    {state === 'done' ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}{!iconOnly && <span>{shown}</span>}
    <span className="sr-only" role="status">{state === 'done' ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed' : ''}</span>
  </button>
}
