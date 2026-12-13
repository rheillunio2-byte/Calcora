import { useEffect, useMemo, useRef, useState } from 'react'
import { Clock3, Search, Trash2, X, CornerDownLeft } from 'lucide-react'
import { filterHistory, formatTime } from '../utils/history.js'
import CopyButton from './CopyButton.jsx'

export default function HistoryDrawer({ items, onClose, onUse, onRemove, onClear }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const [confirming, setConfirming] = useState(false)
  const closeRef = useRef(null)
  const shown = useMemo(() => filterHistory(items, query, kind), [items, query, kind])

  useEffect(() => {
    const previous = document.activeElement
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [onClose])

  return <div className="overlay" onClick={onClose}>
    <aside className="history-drawer" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={(e) => e.stopPropagation()}>
      <div className="drawer-head">
        <div><span className="eyebrow">Saved in this browser</span><h2 id="history-title">Calculation history</h2></div>
        <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close history"><X size={18}/></button>
      </div>
      <div className="history-tools">
        <label className="search-box"><Search size={14} aria-hidden="true"/><span className="sr-only">Search history</span>
          <input type="search" placeholder="Search expressions or results" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label className="sr-only" htmlFor="history-kind">Filter by type</label>
        <select id="history-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="all">All</option><option value="calculator">Calculator</option><option value="solver">Solver</option>
        </select>
      </div>
      <div className="drawer-actions">
        <span>{shown.length === items.length ? `${items.length} saved` : `${shown.length} of ${items.length} shown`}</span>
        {confirming
          ? <span className="confirm-row">Delete all {items.length} entries?
              <button className="danger" onClick={() => { onClear(); setConfirming(false) }}>Yes, clear all</button>
              <button onClick={() => setConfirming(false)}>Cancel</button></span>
          : <button onClick={() => setConfirming(true)} disabled={!items.length}><Trash2 size={14} aria-hidden="true"/> Clear all</button>}
      </div>
      {shown.length ? <ul className="history-list">{shown.map((item) => <li className="history-item" key={item.id}>
        <div className="history-main">
          <small>{item.kind === 'solver' ? 'Solver' : 'Calculator'} · <time dateTime={new Date(item.time).toISOString()}>{formatTime(item.time)}</time></small>
          <b>{item.expr}</b>
          <strong>{item.result}</strong>
        </div>
        <div className="history-btns">
          <button className="icon-btn subtle" onClick={() => onUse(item)} aria-label={`Reuse ${item.expr}`} title="Reuse"><CornerDownLeft size={15}/></button>
          <CopyButton iconOnly label={`Copy result ${item.result}`} text={item.result} />
          <button className="icon-btn subtle" onClick={() => onRemove(item.id)} aria-label={`Delete ${item.expr}`} title="Delete"><Trash2 size={15}/></button>
        </div>
      </li>)}</ul>
        : <div className="history-empty"><Clock3 size={28} aria-hidden="true"/><b>{items.length ? 'Nothing matches your search' : 'No calculations yet'}</b>
          <p>{items.length ? 'Try a different search or filter.' : 'Calculations you run are saved here, and stay after you refresh the page.'}</p></div>}
    </aside>
  </div>
}
