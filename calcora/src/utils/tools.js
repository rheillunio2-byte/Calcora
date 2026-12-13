// Small, exact helper calculators (fractions, percentages, ratios, statistics, polynomials).
import { D, MathError, parse, evalNode, decimalBackend, formatDecimal } from './engine.js'
import { Rational, gcd } from './rational.js'
import { factorRational } from './solver.js'

const num = (s, label = 'value') => {
  const t = String(s ?? '').trim().replace(/−/g, '-')
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) throw new MathError(`"${s}" is not a valid ${label}.`)
  return new D(t)
}
const fmt = (d) => formatDecimal(d).text.replace('-', '−')

export function simplifyFraction(input) {
  const t = String(input || '').trim().replace(/−/g, '-')
  const m = /^(-?[\d.]+(?:e[+-]?\d+)?)\s*(?:\/\s*(-?[\d.]+(?:e[+-]?\d+)?))?$/i.exec(t)
  if (!m) throw new MathError('Enter a fraction such as 18/24, or a decimal such as 0.75.')
  let r
  try {
    r = Rational.fromDecimalString(m[1].replace('-', ''))
    if (m[1].startsWith('-')) r = r.neg()
    if (m[2] !== undefined) {
      let d = Rational.fromDecimalString(m[2].replace('-', ''))
      if (m[2].startsWith('-')) d = d.neg()
      if (d.isZero()) throw new MathError('The denominator cannot be zero.')
      r = r.div(d)
    }
  } catch (e) { if (e instanceof MathError) throw e; throw new MathError('Enter a valid fraction or decimal.') }
  const whole = r.n / r.d
  const rem = (r.n < 0n ? -r.n : r.n) % r.d
  return {
    fraction: r.toString().replace('-', '−'),
    mixed: r.d !== 1n && (r.n > 0n ? r.n : -r.n) > r.d ? `${r.n < 0n ? '−' : ''}${(whole < 0n ? -whole : whole)} ${rem}/${r.d}` : null,
    decimal: r.toDecimalString(12).replace('-', '−'),
    percent: `${new Rational(r.n * 100n, r.d).toDecimalString(8).replace('-', '−')}%`,
    gcd: m[2] !== undefined && /^-?\d+$/.test(m[1]) && /^-?\d+$/.test(m[2]) ? String(gcd(BigInt(m[1]), BigInt(m[2]))) : null
  }
}

export function simplifyRatio(a, b) {
  const x = Rational.fromDecimalString(String(num(a).abs().toFixed())), y = Rational.fromDecimalString(String(num(b).abs().toFixed()))
  if (y.isZero() && x.isZero()) throw new MathError('Both parts cannot be zero.')
  const lcm = (x.d * y.d) / gcd(x.d, y.d)
  const xi = x.n * (lcm / x.d), yi = y.n * (lcm / y.d)
  const g = gcd(xi, yi)
  return { ratio: `${xi / g} : ${yi / g}`, decimal: y.isZero() ? 'undefined' : fmt(new D(xi.toString()).div(yi.toString())) }
}

export function percentOf(p, whole) { return fmt(num(p).mul(num(whole)).div(100)) }
export function whatPercent(part, whole) {
  const w = num(whole); if (w.isZero()) throw new MathError('The whole cannot be zero.')
  return `${fmt(num(part).div(w).mul(100))}%`
}
export function percentChange(from, to) {
  const f = num(from); if (f.isZero()) throw new MathError('The starting value cannot be zero.')
  const c = num(to).minus(f).div(f.abs()).mul(100)
  return { change: `${c.isNeg() ? '' : '+'}${fmt(c)}%`.replace('-', '−'), direction: c.isZero() ? 'no change' : c.isPos() ? 'increase' : 'decrease' }
}
export function adjustByPercent(value, p, sign = 1) { const v = num(value); return fmt(v.plus(v.mul(num(p)).div(100).mul(sign))) }

export function parseNumberList(text) {
  const parts = String(text || '').split(/[\s,;]+/).filter(Boolean)
  if (!parts.length) throw new MathError('Enter some numbers separated by commas or spaces.')
  if (parts.length > 1000) throw new MathError('Please use at most 1000 numbers.')
  return parts.map((p) => num(p, 'number'))
}

export function statistics(text) {
  const xs = parseNumberList(text)
  const n = xs.length
  const sorted = [...xs].sort((a, b) => a.cmp(b))
  const sum = xs.reduce((a, b) => a.plus(b), new D(0))
  const mean = sum.div(n)
  const mid = n % 2 ? sorted[(n - 1) / 2] : sorted[n / 2 - 1].plus(sorted[n / 2]).div(2)
  const counts = new Map()
  xs.forEach((x) => counts.set(x.toString(), (counts.get(x.toString()) || 0) + 1))
  const top = Math.max(...counts.values())
  const mode = top === 1 ? null : [...counts].filter(([, c]) => c === top).map(([k]) => fmt(new D(k)))
  const ss = xs.reduce((a, x) => a.plus(x.minus(mean).pow(2)), new D(0))
  return {
    count: n, sum: fmt(sum), mean: fmt(mean), median: fmt(mid), mode: mode ? mode.join(', ') : 'no repeated value',
    min: fmt(sorted[0]), max: fmt(sorted[n - 1]), range: fmt(sorted[n - 1].minus(sorted[0])),
    populationVariance: fmt(ss.div(n)), populationSD: fmt(ss.div(n).sqrt()),
    sampleVariance: n > 1 ? fmt(ss.div(n - 1)) : 'needs at least 2 values', sampleSD: n > 1 ? fmt(ss.div(n - 1).sqrt()) : 'needs at least 2 values'
  }
}

// Polynomial helpers: coefficients are given highest power first, e.g. "1, -5, 6" for x^2 - 5x + 6.
export function parseCoefficients(text) {
  const parts = String(text || '').split(/[\s,;]+/).filter(Boolean)
  if (parts.length < 2 || parts.length > 9) throw new MathError('Enter 2 to 9 coefficients, highest power first (e.g. 1, −5, 6).')
  const cs = parts.map((p) => { try { return Rational.fromDecimalString(p.replace('−', '-').replace(/^-/, '')) } catch { throw new MathError(`"${p}" is not a valid coefficient.`) } }).map((r, i) => (/^[-−]/.test(parts[i]) ? r.neg() : r))
  if (cs[0].isZero()) throw new MathError('The first (highest-power) coefficient cannot be zero.')
  return cs
}

export function evaluatePolynomial(coeffText, xText) {
  const cs = parseCoefficients(coeffText)
  const x = Rational.fromDecimalString(String(xText).trim().replace('−', '-').replace(/^-/, ''))
  const xr = /^[-−]/.test(String(xText).trim()) ? x.neg() : x
  const v = cs.reduce((acc, c) => acc.mul(xr).add(c), new Rational(0))
  return v.isInt() ? v.toString().replace('-', '−') : `${v.toString().replace('-', '−')} (= ${v.toDecimalString(12).replace('-', '−')})`
}

export function evalAt(expression, angleMode, vars) {
  return formatDecimal(evalNode(parse(expression, { symbols: Object.keys(vars) }), decimalBackend(angleMode), { vars })).text
}

export function factorPolynomial(coeffText) {
  const cs = parseCoefficients(coeffText)
  const r = factorRational([...cs].reverse())
  return { text: r.text, note: r.rootsFound === 0 && !r.complete ? 'No rational roots were found, so no factors over the rationals were extracted (it may still factor using irrational numbers).' : r.complete ? 'Fully factored over the rational numbers.' : 'A remaining factor has no rational roots; it may factor further over irrational numbers.' }
}
