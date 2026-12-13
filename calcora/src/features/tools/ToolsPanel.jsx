import { useState } from 'react'
import { Wrench } from 'lucide-react'
import { MathError } from '../../utils/engine.js'
import { simplifyFraction, simplifyRatio, percentOf, whatPercent, percentChange, adjustByPercent, statistics, evaluatePolynomial, factorPolynomial } from '../../utils/tools.js'
import CopyButton from '../../components/CopyButton.jsx'

function Tool({ id, title, help, fields, run, wide }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.def ?? ''])))
  const [out, setOut] = useState(null)
  const [error, setError] = useState('')
  function submit(e) {
    e.preventDefault()
    try { setOut(run(values)); setError('') } catch (err) { setOut(null); setError(err instanceof MathError ? err.message : 'Please check your input.') }
  }
  return <section className={`panel tool-card ${wide ? 'wide' : ''}`} aria-labelledby={`${id}-t`}>
    <h3 id={`${id}-t`}>{title}</h3><p className="hint">{help}</p>
    <form onSubmit={submit} noValidate>
      <div className="tool-fields">{fields.map((f) => <label key={f.key} className={f.wide ? 'wide' : ''}>{f.label}
        <input value={values[f.key]} placeholder={f.ph} onChange={(e) => { setValues({ ...values, [f.key]: e.target.value }); setError('') }} spellCheck="false" inputMode={f.mode || 'text'} /></label>)}</div>
      <button className="solve-btn" type="submit">Calculate</button>
    </form>
    {error && <div className="inline-error" role="alert">{error}</div>}
    {out && <dl className="tool-out" aria-live="polite">{out.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {out && <CopyButton label="Copy results" text={() => out.map(([k, v]) => `${k}: ${v}`).join('\n')} />}
  </section>
}

export default function ToolsPanel() {
  return <div className="tools-grid">
    <Tool id="frac" title="Fraction simplifier" help="Reduce a fraction or convert a decimal to an exact fraction." fields={[{ key: 'v', label: 'Fraction or decimal', def: '18/24', ph: '18/24 or 0.75' }]}
      run={({ v }) => { const r = simplifyFraction(v); return [['Simplified', r.fraction], ...(r.mixed ? [['Mixed number', r.mixed]] : []), ['Decimal', r.decimal], ['Percent', r.percent], ...(r.gcd ? [['Greatest common divisor', r.gcd]] : [])] }} />
    <Tool id="ratio" title="Ratio simplifier" help="Reduce a ratio a : b to its simplest whole-number form." fields={[{ key: 'a', label: 'a', def: '12', mode: 'decimal' }, { key: 'b', label: 'b', def: '18', mode: 'decimal' }]}
      run={({ a, b }) => { const r = simplifyRatio(a, b); return [['Simplest ratio', r.ratio], ['a ÷ b', r.decimal]] }} />
    <Tool id="pct1" title="Percentages" help="Find a percentage of a number, what percent one number is of another, or a percent change." wide
      fields={[{ key: 'p', label: 'Percent', def: '15', mode: 'decimal' }, { key: 'w', label: 'of (whole)', def: '240', mode: 'decimal' }, { key: 'from', label: 'Change: from', def: '80', mode: 'decimal' }, { key: 'to', label: 'to', def: '100', mode: 'decimal' }]}
      run={({ p, w, from, to }) => { const c = percentChange(from, to); return [[`${p}% of ${w}`, percentOf(p, w)], [`${p} is what % of ${w}`, whatPercent(p, w)], [`${w} increased by ${p}%`, adjustByPercent(w, p, 1)], [`${w} decreased by ${p}%`, adjustByPercent(w, p, -1)], [`Change from ${from} to ${to}`, `${c.change} (${c.direction})`]] }} />
    <Tool id="stats" title="Statistics" help="Mean, median, mode, spread and standard deviation for a list of numbers." wide fields={[{ key: 'list', label: 'Numbers (comma or space separated)', def: '4, 8, 15, 16, 23, 42', wide: true }]}
      run={({ list }) => { const s = statistics(list); return [['Count', s.count], ['Sum', s.sum], ['Mean', s.mean], ['Median', s.median], ['Mode', s.mode], ['Minimum', s.min], ['Maximum', s.max], ['Range', s.range], ['Population variance', s.populationVariance], ['Population std. deviation', s.populationSD], ['Sample variance', s.sampleVariance], ['Sample std. deviation', s.sampleSD]] }} />
    <Tool id="poly" title="Polynomial evaluate &amp; factor" help="Enter coefficients from the highest power down: 1, −5, 6 means x² − 5x + 6. Factors are found over the rational numbers." wide
      fields={[{ key: 'c', label: 'Coefficients', def: '1, -5, 6', wide: true }, { key: 'x', label: 'Evaluate at x =', def: '2', mode: 'decimal' }]}
      run={({ c, x }) => { const f = factorPolynomial(c); return [['Factored form', f.text], ['Note', f.note], [`Value at x = ${x}`, evaluatePolynomial(c, x)]] }} />
  </div>
}
