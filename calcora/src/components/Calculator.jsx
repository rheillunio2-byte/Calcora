import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Delete, Equal, FunctionSquare, RotateCcw, Sigma, Sparkles, ArrowUpRight, Keyboard } from 'lucide-react'
import { evaluate, MathError } from '../utils/engine.js'
import CopyButton from './CopyButton.jsx'

const scientific = [
  ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['√', 'sqrt('], ['x²', '^2'], ['xʸ', '^'],
  ['log', 'log('], ['ln', 'ln('], ['(', '('], [')', ')'], ['π', 'π'], ['e', 'e'],
  ['asin', 'asin('], ['acos', 'acos('], ['atan', 'atan('], ['n!', '!'], ['ans', 'ans'], ['|x|', 'abs(']
]
const standard = [
  ['AC', 'clear', 'Clear everything'], ['±', 'sign', 'Change sign'], ['%', '%', 'Percent'], ['÷', '÷', 'Divide'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['×', '×', 'Multiply'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['−', '−', 'Subtract'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'Add'],
  ['⌫', 'back', 'Delete last character'], ['0', '0'], ['.', '.', 'Decimal point'], ['=', 'equals', 'Calculate']
]
const OPERATORS = /^[+−×÷^!%*/-]/

export default function Calculator({ angleMode, setAngleMode, ans, onResult, onOpenSolver, active, seed }) {
  const [expression, setExpression] = useState('')
  const [committed, setCommitted] = useState(null) // { text, rounded, full } of the last "="
  const [error, setError] = useState('')
  const [sciOpen, setSciOpen] = useState(true)
  const [justEvaluated, setJustEvaluated] = useState(false)
  const inputRef = useRef(null)
  const caret = useRef(null)

  // Expression handed over from history.
  useEffect(() => { if (seed?.text !== undefined) { setExpression(seed.text); setCommitted(null); setError(''); setJustEvaluated(false) } }, [seed])

  useLayoutEffect(() => {
    if (caret.current !== null && inputRef.current) { inputRef.current.setSelectionRange(caret.current, caret.current); caret.current = null }
  })

  const preview = useMemo(() => {
    if (!expression.trim()) return null
    try { return evaluate(expression, { angleMode, ans: ans?.value ?? null }) } catch { return null }
  }, [expression, angleMode, ans])

  function edit(fn) {
    const el = inputRef.current
    const start = el ? el.selectionStart : expression.length
    const end = el ? el.selectionEnd : expression.length
    const { text, pos } = fn(expression, start ?? expression.length, end ?? expression.length)
    caret.current = pos
    setExpression(text); setError('')
  }
  function insert(value) {
    if (justEvaluated) { // after "=", an operator continues from the answer; anything else starts fresh
      const next = OPERATORS.test(value) && ans ? `ans${value}` : value
      setJustEvaluated(false); setCommitted(null); setError('')
      caret.current = next.length; setExpression(next); return
    }
    edit((t, s, e) => ({ text: t.slice(0, s) + value + t.slice(e), pos: s + value.length }))
  }
  function backspace() {
    edit((t, s, e) => (s !== e ? { text: t.slice(0, s) + t.slice(e), pos: s } : s === 0 ? { text: t, pos: 0 } : { text: t.slice(0, s - 1) + t.slice(s), pos: s - 1 }))
  }
  function clearAll() { setExpression(''); setCommitted(null); setError(''); setJustEvaluated(false); inputRef.current?.focus() }
  function toggleSign() {
    edit((t) => {
      if (!t) return { text: '−', pos: 1 }
      const m = /^[−-]\((.*)\)$/.exec(t)
      const next = m ? m[1] : `−(${t})`
      return { text: next, pos: next.length }
    })
  }
  function calculate() {
    if (!expression.trim()) return
    try {
      const r = evaluate(expression, { angleMode, ans: ans?.value ?? null })
      setCommitted(r); setError(''); setJustEvaluated(true)
      onResult(expression.trim(), r)
    } catch (e) {
      setCommitted(null); setError(e instanceof MathError ? e.message : 'Could not calculate that expression.')
    }
  }
  function press(value) {
    if (value === 'clear') return clearAll()
    if (value === 'back') return backspace()
    if (value === 'sign') return toggleSign()
    if (value === 'equals') return calculate()
    insert(value)
  }

  // Global keyboard support – never interferes with typing in fields or with focused buttons/links.
  useEffect(() => {
    if (!active) return undefined
    const onKey = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      if (t === inputRef.current || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(t.tagName)) return
      if (document.querySelector('[role="dialog"]')) return
      if (e.key === 'Enter') { e.preventDefault(); calculate() }
      else if (e.key === 'Backspace') { e.preventDefault(); inputRef.current?.focus(); backspace() }
      else if (e.key === 'Escape') { clearAll() }
      else if (e.key.length === 1 && /[0-9a-z+\-*/^().,!%=]/i.test(e.key)) {
        e.preventDefault(); inputRef.current?.focus()
        if (e.key === '=') calculate(); else insert(e.key)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function onInputKey(e) {
    if (e.key === 'Enter') { e.preventDefault(); calculate() }
    else if (e.key === 'Escape') { e.preventDefault(); clearAll() }
  }

  const shown = committed ?? preview
  return <div className="workspace-grid">
    <section className="calculator-card panel" aria-labelledby="calc-title">
      <div className="panel-head">
        <div className="panel-title"><div className="title-icon"><FunctionSquare size={17}/></div><div><b id="calc-title">Calculator</b><small>Standard &amp; scientific</small></div></div>
        <div className="panel-tools" role="group" aria-label="Angle mode">
          {['DEG', 'RAD'].map((m) => <button key={m} className={`mode-pill ${angleMode === m ? 'selected' : ''}`} aria-pressed={angleMode === m} onClick={() => setAngleMode(m)}>{m}</button>)}
          <button className="icon-btn subtle" onClick={clearAll} aria-label="Reset calculator" title="Reset"><RotateCcw size={15}/></button>
        </div>
      </div>
      <div className="display">
        <label className="display-label" htmlFor="calc-expression">Expression <span>{shown && !committed ? 'live preview' : ''}</span></label>
        <input id="calc-expression" ref={inputRef} className="expression-input" value={expression} spellCheck="false" autoComplete="off" autoCapitalize="off" inputMode="none"
          placeholder="0" aria-describedby="calc-result" onChange={(e) => { setExpression(e.target.value); setError(''); setJustEvaluated(false); setCommitted(null) }} onKeyDown={onInputKey} />
        <div className="result-row" id="calc-result">
          <span className="equals-sign" aria-hidden="true">=</span>
          {error ? <strong className="result-error" role="alert">{error}</strong>
            : <strong key={shown ? shown.text : 'none'} className="pop" aria-live="polite" title={shown?.rounded ? `More digits: ${shown.full}` : undefined}>{shown ? `${shown.rounded ? '≈ ' : ''}${shown.text}` : '0'}</strong>}
          <CopyButton iconOnly label="Copy result" text={() => shown?.text ?? '0'} />
        </div>
        {shown?.rounded && !error && <small className="precision-note">Rounded to 14 significant digits for display.</small>}
      </div>
      <div className="scientific-head"><span><Sigma size={15}/> Scientific functions</span>
        <button onClick={() => setSciOpen(!sciOpen)} aria-expanded={sciOpen} aria-controls="sci-grid">{sciOpen ? 'Collapse' : 'Expand'} <ChevronDown size={14} className={sciOpen ? 'rotate' : ''}/></button></div>
      {sciOpen && <div id="sci-grid" className="scientific-grid">{scientific.map(([label, value]) => <button key={label} className="sci-key" onClick={() => press(value)} aria-label={label === 'ans' ? 'Previous answer' : label}>{label}</button>)}</div>}
      <div className="keypad">{standard.map(([label, value, aria]) => <button key={label}
        className={`key ${['÷', '×', '−', '+'].includes(label) ? 'operator' : ''} ${label === 'AC' ? 'clear-key' : ''} ${label === '=' ? 'equals-key' : ''}`}
        aria-label={aria} onClick={() => press(value)}>{label === '⌫' ? <Delete size={18} aria-hidden="true"/> : label === '=' ? <Equal size={20} aria-hidden="true"/> : label}</button>)}</div>
      <div className="keyboard-hint"><Keyboard size={13} aria-hidden="true"/> Type with your keyboard · Enter = calculate · Esc = clear · Backspace = delete</div>
    </section>
    <aside className="right-column">
      <section className="quick-card panel"><div className="quick-head"><div><span className="eyebrow">Quick access</span><h3>Useful constants</h3></div></div>
        <div className="constant-list">{[['π', 'Pi', '3.14159265359', 'π'], ['e', 'Euler’s number', '2.71828182846', 'e'], ['√2', 'Square root of 2', '1.41421356237', 'sqrt(2)'], ['φ', 'Golden ratio', '1.61803398875', '(1+sqrt(5))/2']].map(([s, n, v, ins]) =>
          <button className="constant-row" key={s} onClick={() => insert(ins)} aria-label={`Insert ${n}`}><span className="constant-symbol">{s}</span><span className="constant-name"><b>{n}</b><small>{v}</small></span><ArrowUpRight size={15} aria-hidden="true"/></button>)}</div></section>
      <section className="tip-card"><div className="tip-spark"><Sparkles size={17}/></div><div><b>Need to solve for x?</b><p>The calculator evaluates numbers. Use the Smart Solver for equations and step-by-step working.</p><button onClick={onOpenSolver}>Open Smart Solver <ArrowUpRight size={14}/></button></div></section>
      <section className="recent-card panel"><div className="recent-head"><h3>Previous answer</h3></div>
        {ans ? <button className="recent-row" onClick={() => insert('ans')}><span><small>Insert as ans</small><b>{ans.text}</b></span></button> : <div className="empty-recent">Press = and your answer is kept here as <code>ans</code>.</div>}</section>
    </aside>
  </div>
}
