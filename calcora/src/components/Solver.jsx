import { useEffect, useState } from 'react'
import { BookOpen, CircleHelp, Lightbulb, Sparkles, Sigma, CheckCircle2, Info } from 'lucide-react'
import { solveProblem, solutionToText } from '../utils/solve.js'
import { MathError } from '../utils/engine.js'
import { PRACTICE } from '../utils/practice.js'
import CopyButton from './CopyButton.jsx'
import OcrPanel from '../features/ocr/OcrPanel.jsx'

const EXAMPLES = ['(24 × 5) + 18 ÷ 3', '2x + 4 = 10', 'x^2 - 5x + 6 = 0', 'sin(30) + cos(60)']

function problemType(sol) {
  if (sol.kind === 'expression') return 'Arithmetic expression'
  if (sol.degree === 0) return sol.status === 'identity' ? 'Identity' : 'Contradiction'
  return { 1: 'Linear equation', 2: 'Quadratic equation' }[sol.degree] || `Polynomial equation (degree ${sol.degree})`
}
function concept(sol) {
  if (sol.kind === 'expression') return 'Order of operations: brackets and functions first, then powers, then × and ÷ from left to right, then + and − from left to right.'
  if (sol.degree === 1) return 'A linear equation has the form ax + b = 0. Do the same operation to both sides until x is alone; the equation stays balanced.'
  if (sol.degree === 2) return 'A quadratic equation ax² + bx + c = 0 can have two, one or no real solutions. The discriminant Δ = b² − 4ac decides: Δ > 0 two roots, Δ = 0 one repeated root, Δ < 0 none (over the reals).'
  if (sol.degree >= 3) return 'For cubic and higher polynomials, Calcora looks for rational roots with the Rational Root Theorem: any rational root p/q has p dividing the constant term and q dividing the leading coefficient.'
  return ''
}

export default function Solver({ angleMode, ans, onSolved, seed }) {
  const [input, setInput] = useState('')
  const [solution, setSolution] = useState(null)
  const [error, setError] = useState('')
  const [loadedNotice, setLoadedNotice] = useState('')
  const [topic, setTopic] = useState('all')

  useEffect(() => { if (seed?.text !== undefined) { setInput(seed.text); setSolution(null); setError(''); setLoadedNotice('') } }, [seed])

  function run() {
    setLoadedNotice('')
    try {
      const sol = solveProblem(input, { angleMode, ans: ans?.value ?? null })
      setSolution(sol); setError('')
      onSolved(sol.input, sol.resultText)
    } catch (e) {
      setSolution(null); setError(e instanceof MathError ? e.message : 'Something went wrong while solving this problem.')
    }
  }
  const topics = ['all', ...new Set(PRACTICE.map((p) => p.topic))]

  return <div className="solver-layout">
    <section className="solver-card panel" aria-labelledby="solver-title">
      <div className="solver-title"><div className="title-icon purple"><Sparkles size={18}/></div><div><b id="solver-title">Smart math solver</b><small>Expressions, linear and quadratic equations</small></div></div>
      <label className="field-label" htmlFor="solver">Enter your problem</label>
      <textarea id="solver" value={input} maxLength={300} rows={3} spellCheck="false"
        onChange={(e) => { setInput(e.target.value); setLoadedNotice('') }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) { e.preventDefault(); run() } }}
        placeholder={'Try something like:\n(24 × 5) + 18 ÷ 3\n2x + 4 = 10\nx^2 - 5x + 6 = 0'} aria-describedby="solver-help" />
      <div id="solver-help" className="field-help"><CircleHelp size={13} aria-hidden="true"/> One problem per line · Enter to solve · use ^ for powers, e.g. x^2</div>
      {loadedNotice && <div className="inline-notice" role="status"><Info size={14} aria-hidden="true"/> {loadedNotice}</div>}
      <OcrPanel onConfirm={(text) => { setInput(text); setSolution(null); setError(''); setLoadedNotice('Loaded from your image. Check it once more, then press “Solve problem”.'); document.getElementById('solver')?.focus() }} />
      <div className="solver-controls">
        <span><CircleHelp size={14} aria-hidden="true"/> Supported: arithmetic, linear and quadratic equations (cubics only with rational roots)</span>
        <button className="solve-btn" onClick={run}><Sparkles size={16} aria-hidden="true"/> Solve problem</button>
      </div>
      <div className="examples"><span>Try an example</span>{EXAMPLES.map((ex) => <button key={ex} onClick={() => { setInput(ex); setSolution(null); setError('') }}>{ex}</button>)}</div>
      <details className="practice">
        <summary>Practice problems ({PRACTICE.length})</summary>
        <div className="practice-filter" role="group" aria-label="Practice topic">{topics.map((t) => <button key={t} className={topic === t ? 'selected' : ''} aria-pressed={topic === t} onClick={() => setTopic(t)}>{t === 'all' ? 'All' : t}</button>)}</div>
        <ul className="practice-list">{PRACTICE.filter((p) => topic === 'all' || p.topic === topic).map((p) => <li key={p.id}>
          <button onClick={() => { setInput(p.problem); setSolution(null); setError('') }}><code>{p.problem}</code><small>{p.topic} · {p.level}</small></button></li>)}</ul>
        <p className="hint">Try it yourself first, then press Solve to check your answer. Every practice problem is verified by the solver’s automated tests.</p>
      </details>
    </section>

    <section className="solution-card panel" aria-labelledby="solution-title" aria-live="polite">
      <div className="solution-head"><div><span className="eyebrow">Your solution</span><h3 id="solution-title">Worked answer</h3></div><div className="solution-icon"><BookOpen size={18}/></div></div>
      {error ? <div className="error-state" role="alert"><CircleHelp size={22} aria-hidden="true"/><b>Couldn’t solve that</b><p>{error}</p></div>
        : !solution ? <div className="solution-empty"><div className="empty-orbit"><Sigma size={30}/></div><b>Your worked solution will appear here</b><p>Type a problem or scan one from an image. Calcora shows each valid step and checks the answer.</p></div>
        : <div className="solution-content" key={solution.input + solution.resultText}>
          <div className="type-row"><span className="type-badge">{problemType(solution)}</span>
            <span className={`complete-badge ${solution.completeness === 'full' ? 'ok' : 'warn'}`}>{solution.completeness === 'full' ? <><CheckCircle2 size={13} aria-hidden="true"/> Complete worked solution</> : 'Final answer only'}</span></div>
          <div className="problem-chip">{solution.input}</div>
          <div className="answer-block"><span>Final answer</span><strong>{solution.resultText}</strong>
            <CopyButton label="Copy answer" text={solution.resultText.replace(/^≈ /, '')} /></div>
          {solution.completeness !== 'full' && <div className="inline-notice warn" role="note"><Info size={14} aria-hidden="true"/> A complete walkthrough isn’t available for this problem, so only the verified final answer is shown.{solution.notes?.[0] ? ` ${solution.notes[0]}` : ''}</div>}
          {solution.steps.length > 0 && <>
            <div className="steps-heading"><span><BookOpen size={15}/> Step by step</span><span>{solution.steps.length} steps</span></div>
            <ol className="steps-list">{solution.steps.map((step, i) => <li key={i} style={{ '--i': i }} className={step.final ? 'final-step' : ''}><span>{String(i + 1).padStart(2, '0')}</span>
              <div><small>{step.label}</small><code>{step.math}</code>{step.note && <em className="step-note">{step.note}</em>}</div></li>)}</ol></>}
          {solution.completeness === 'full' && solution.notes?.length > 0 && solution.notes.map((n) => <div className="inline-notice" key={n}><Info size={14} aria-hidden="true"/> {n}</div>)}
          {solution.completeness !== 'full' && solution.notes?.slice(1).map((n) => <div className="inline-notice" key={n}><Info size={14} aria-hidden="true"/> {n}</div>)}
          {concept(solution) && <div className="explain-note"><Lightbulb size={15} aria-hidden="true"/> {concept(solution)}</div>}
          <CopyButton label="Copy full solution" text={() => solutionToText(solution)} className="wide" />
        </div>}
    </section>
  </div>
}
