// Exact polynomial equation solver (one variable, rational coefficients).
// Supports linear and quadratic equations with complete worked solutions, and cubic or
// higher equations only when rational roots can be found (reported as a partial solution).
import { D, MathError, parse, evalNode, normalizeInput, FUNCTIONS, formatDecimal } from './engine.js'
import { Rational, gcd, isqrt } from './rational.js'

const R0 = new Rational(0), R1 = new Rational(1)
const MAX_DEGREE = 12
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const sup = (n) => String(n).split('').map((d) => SUP[d]).join('')
const minus = (s) => s.replace(/-/g, '−')

/* ---------------------------------------------------------- polynomials */
const trim = (p) => { const q = [...p]; while (q.length > 1 && q[q.length - 1].isZero()) q.pop(); return q }
const degree = (p) => trim(p).length - 1
const padd = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] || R0).add(b[i] || R0)))
const pneg = (a) => a.map((c) => c.neg())
const pmul = (a, b) => {
  const out = Array.from({ length: a.length + b.length - 1 }, () => R0)
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] = out[i + j].add(x.mul(y)) }))
  return trim(out)
}
const unsupported = (why) => new MathError(`This equation type is not supported: ${why}. Try the calculator or graph tab for a numerical look.`)

function polyBackend(v) {
  return {
    num: (s) => [Rational.fromDecimalString(s)],
    constant: (name) => { throw unsupported(`the constant "${name === 'pi' ? 'π' : name}" is not a rational coefficient`) },
    symbol: (name) => { if (name !== v) throw unsupported('only one variable is allowed'); return [R0, R1] },
    neg: pneg,
    add: padd,
    sub: (a, b) => padd(a, pneg(b)),
    mul: pmul,
    div: (a, b) => {
      if (degree(b) > 0) throw unsupported(`"${v}" appears in a denominator`)
      if (b[0].isZero()) throw new MathError('Division by zero in the equation.')
      return trim(a.map((c) => c.div(b[0])))
    },
    pow: (a, b) => {
      if (degree(b) > 0 || !b[0].isInt() || b[0].isNeg()) throw unsupported(`the exponent must be a non-negative whole number (found a variable, fraction or negative exponent)`)
      const k = Number(b[0].n)
      if (degree(a) * k > MAX_DEGREE) throw unsupported(`the degree would exceed ${MAX_DEGREE}`)
      let r = [R1]
      for (let i = 0; i < k; i++) r = pmul(r, a)
      return r
    },
    fact: () => { throw unsupported('factorials of expressions are not polynomial') },
    fn: (name) => { throw unsupported(`the function ${name}() is not polynomial`) }
  }
}

const peval = (p, x) => p.reduceRight((acc, c) => acc.mul(x).add(c), R0)

/* ------------------------------------------------------------ formatting */
export function fmtRational(r) { return minus(r.toString()) }
function coefText(r) { return r.isInt() ? minus(r.toString()) : `(${minus(r.toString())})` }
export function polyText(p, v = 'x') {
  const q = trim(p)
  let out = ''
  for (let i = q.length - 1; i >= 0; i--) {
    const c = q[i]
    if (c.isZero()) continue
    const a = c.abs()
    const body = i === 0 ? (a.isInt() ? a.toString() : `(${a.toString()})`)
      : `${a.eq(1) ? '' : a.isInt() ? a.toString() : `(${a.toString()})`}${v}${i > 1 ? sup(i) : ''}`
    out += out ? (c.isNeg() ? ' − ' : ' + ') + body : (c.isNeg() ? '−' : '') + body
  }
  return out || '0'
}
const decText = (r) => { const s = r.toDecimalString(12); return minus(s) }

/* ----------------------------------------------------------- root finding */
function squareFree(n) { // n: positive BigInt -> [k, m] with sqrt(n) = k*sqrt(m)
  let k = 1n, m = n
  for (let f = 2n; f * f <= m && f < 100000n; f++) while (m % (f * f) === 0n) { m /= f * f; k *= f }
  return [k, m]
}

function rationalRoots(intCoeffs) { // intCoeffs: BigInt[] ascending, integers
  const roots = []
  let p = intCoeffs.map((c) => new Rational(c))
  while (degree(p) > 0 && p[0].isZero()) { roots.push(R0); p = p.slice(1) }
  if (degree(p) < 1) return { roots, rest: p }
  const lcm = p.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1n)
  const ints = p.map((c) => c.n * (lcm / c.d))
  const a0 = ints[0] < 0n ? -ints[0] : ints[0], an = ints[ints.length - 1] < 0n ? -ints[ints.length - 1] : ints[ints.length - 1]
  if (a0 > 10n ** 7n || an > 10n ** 7n) return { roots, rest: p, skipped: true }
  const divs = (n) => { const o = []; for (let i = 1n; i * i <= n; i++) if (n % i === 0n) { o.push(i); if (i * i !== n) o.push(n / i) } return o }
  const cand = []
  for (const a of divs(a0)) for (const b of divs(an)) { cand.push(new Rational(a, b), new Rational(-a, b)) }
  let cur = p, changed = true
  while (changed && degree(cur) > 0) {
    changed = false
    for (const c of cand) {
      if (peval(cur, c).isZero()) {
        roots.push(c)
        // synthetic division by (x - c)
        const n = cur.length - 1, q = Array(n)
        let carry = R0
        for (let i = n; i >= 1; i--) { carry = cur[i].add(carry.mul(c)); q[i - 1] = carry }
        cur = trim(q); changed = true; break
      }
    }
  }
  return { roots, rest: cur }
}

function radForm(p, term, d, sign) {
  const num = p === 0n ? (sign === '−' ? `−${term}` : sign === '±' ? `±${term}` : term) : `${minus(String(p))} ${sign} ${term}`
  if (d === 1n) return num
  return p === 0n ? `${num} ÷ ${d}` : `(${num}) ÷ ${d}`
}

// Builds steps + roots for an integer quadratic. coeffs: [c, b, a] as Rational integers.
function quadraticWork(poly, v, steps) {
  const [c, b, a] = poly
  const A = a.n, B = b.n, C = c.n
  const disc = B * B - 4n * A * C
  const roots = []
  steps.push({ label: 'Identify the coefficients of ax² + bx + c = 0', math: `a = ${minus(String(A))},  b = ${minus(String(B))},  c = ${minus(String(C))}` })
  steps.push({ label: 'Compute the discriminant Δ = b² − 4ac', math: `Δ = (${minus(String(B))})² − 4·(${minus(String(A))})·(${minus(String(C))}) = ${minus(String(disc))}` })
  const two = 2n * A
  if (disc < 0n) {
    steps.push({ label: 'Δ is negative, so the parabola never crosses the x-axis', math: 'There are no real solutions.', final: true,
      note: `Over the complex numbers: ${v} = (${minus(String(-B))} ± i√${-disc}) / ${minus(String(two))}.` })
    return { roots, disc, complexNote: true }
  }
  if (disc === 0n) {
    const r = new Rational(-B, two)
    steps.push({ label: 'Δ = 0, so there is one repeated (double) root: x = −b / 2a', math: `${v} = ${minus(String(-B))} ÷ ${minus(String(two))} = ${fmtRational(r)}` })
    roots.push({ r, mult: 2 })
    return { roots, disc }
  }
  const s = isqrt(disc)
  steps.push({ label: 'Δ > 0, so there are two real roots: x = (−b ± √Δ) / 2a',
    math: `${v} = (${minus(String(-B))} ± √${disc}) ÷ ${minus(String(two))}` })
  if (s * s === disc) {
    const r1 = new Rational(-B + s, two), r2 = new Rational(-B - s, two)
    steps.push({ label: `√${disc} = ${s}, so both roots are rational`, math: `${v} = (${minus(String(-B))} + ${s}) ÷ ${minus(String(two))} = ${fmtRational(r1)}   or   ${v} = (${minus(String(-B))} − ${s}) ÷ ${minus(String(two))} = ${fmtRational(r2)}` })
    roots.push({ r: r1, mult: 1 }, { r: r2, mult: 1 })
  } else {
    const [k, m] = squareFree(disc)
    let g = gcd(gcd(-B, k), two)
    let p = -B / g, q = k / g, d = two / g
    if (d < 0n) { p = -p; d = -d; /* sign flip swaps ± roles only */ }
    const term = `${q === 1n ? '' : q}√${m}`
    steps.push({ label: k === 1n ? `√${disc} cannot be simplified further` : `Simplify √${disc} = ${k}√${m}`,
      math: `${v} = ${radForm(p, term, d, '±')}`, note: 'These are the exact roots (irrational); decimals below are approximations.' })
    const sq = new D(m.toString()).sqrt()
    for (const sign of [1, -1]) {
      const val = new D(p.toString()).plus(sq.mul(q.toString()).mul(sign)).div(d.toString())
      roots.push({ exact: radForm(p, term, d, sign > 0 ? '+' : '−'), value: val, mult: 1 })
    }
  }
  return { roots, disc }
}

/* ---------------------------------------------------------------- driver */
function detectVariable(src) {
  const names = Object.keys(FUNCTIONS).join('|')
  const stripped = normalizeInput(src).toLowerCase().replace(new RegExp(`(?<![a-z])(${names}|pi|ans)(?![a-z])`, 'g'), ' ')
  const letters = [...new Set(stripped.match(/[a-z]/g) || [])]
  if (!letters.length) throw new MathError('No variable found. Try an equation such as 2x + 4 = 10.')
  if (letters.length > 1) throw new MathError(`Only one-variable equations are supported (found: ${letters.join(', ')}).`)
  return letters[0]
}

const clean = (s) => minus(normalizeInput(s).replace(/\*/g, '×').replace(/\//g, '÷').replace(/\s+/g, ' ').trim()).replace(/\bpi\b/g, 'π')

export function solveEquation(input) {
  const raw = String(input || '')
  if (/[<>≤≥≠]/.test(raw)) throw new MathError('Inequalities are not supported yet. Only equations with a single "=" can be solved.')
  const parts = raw.split('=')
  if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) throw new MathError('Enter one complete equation with a single equals sign, such as 2x + 4 = 10.')
  const v = detectVariable(raw)
  const B = polyBackend(v)
  const Lp = evalNode(parse(parts[0], { symbols: [v], ans: false }), B)
  const Rp = evalNode(parse(parts[1], { symbols: [v], ans: false }), B)
  const P = padd(Lp, pneg(Rp))
  const deg = degree(P)
  const steps = [{ label: 'Original equation', math: `${clean(parts[0])} = ${clean(parts[1])}` }]
  const simple = `${polyText(Lp, v)} = ${polyText(Rp, v)}`
  const flat = (t) => t.replace(/\s/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^' + [...m].map((c) => SUP.indexOf(c)).join(''))
  if (flat(simple) !== flat(steps[0].math)) steps.push({ label: 'Expand brackets and combine like terms on each side', math: simple })
  const out = { kind: 'equation', variable: v, input: steps[0].math, degree: deg, steps, solutions: [], notes: [], completeness: 'full' }
  const moved = `${polyText(P, v)} = 0`
  if (!Rp.every((c) => c.isZero())) steps.push({ label: 'Subtract the right side from both sides so one side is 0', math: moved })

  if (deg === 0) {
    if (P[0].isZero()) {
      steps.push({ label: 'Both sides are identical', math: '0 = 0', final: true })
      return { ...out, status: 'identity', resultText: `Every real number is a solution (identity).`, solutions: [] }
    }
    steps.push({ label: `The ${v} terms cancel and leave a false statement`, math: `${fmtRational(P[0])} = 0`, final: true })
    return { ...out, status: 'no-solution', resultText: 'No solution (the equation is a contradiction).' }
  }

  if (deg === 1) {
    const [b, a] = P
    if (!b.isZero()) steps.push({ label: `Subtract ${fmtRational(b)} from both sides`.replace('Subtract −', 'Add ').replace(/^Add (.*) from both/, 'Add $1 to both'), math: `${polyText([R0, a], v)} = ${fmtRational(b.neg())}` })
    const r = b.neg().div(a)
    if (!a.eq(1)) steps.push({ label: `Divide both sides by ${fmtRational(a)}`, math: `${v} = ${fmtRational(b.neg())} ÷ ${coefText(a)}` })
    steps.push({ label: 'Simplify', math: `${v} = ${fmtRational(r)}${r.isInt() ? '' : `  (= ${decText(r)})`}`, final: true })
    out.solutions = [{ rational: r, exact: fmtRational(r), approx: decText(r), mult: 1 }]
  } else if (deg === 2) {
    const lcm = P.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1n)
    let Q = P
    if (lcm > 1n) {
      Q = P.map((c) => c.mul(new Rational(lcm)))
      steps.push({ label: `Multiply both sides by ${lcm} to clear fractions and decimals`, math: `${polyText(Q, v)} = 0` })
    }
    const w = quadraticWork(trim(Q), v, steps)
    out.solutions = w.roots.map((r) => r.r
      ? { rational: r.r, exact: fmtRational(r.r), approx: decText(r.r), mult: r.mult }
      : { value: r.value, exact: r.exact, approx: formatDecimal(r.value, 12).text.replace('-', '−'), mult: 1 })
    if (!w.roots.length) return { ...out, status: 'no-real-solution', resultText: 'No real solutions.', notes: ['The equation has two complex solutions (see the last step).'] }
  } else {
    // Cubic or higher: rational roots only.
    const lcm = P.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1n)
    const Q = P.map((c) => c.mul(new Rational(lcm)))
    if (lcm > 1n) steps.push({ label: `Multiply both sides by ${lcm} to clear fractions and decimals`, math: `${polyText(Q, v)} = 0` })
    const { roots, rest, skipped } = rationalRoots(Q.map((c) => c.n))
    if (!roots.length) throw unsupported(`this degree-${deg} equation has no rational roots, and solving other cubic or higher-degree equations is not implemented`)
    out.completeness = degree(rest) <= 2 ? 'full' : 'partial'
    steps.push({ label: 'Search for rational roots (Rational Root Theorem) and divide them out', math: roots.map((r) => `${v} = ${fmtRational(r)}`).join(',  '), note: skipped ? 'Coefficients were too large to search exhaustively.' : undefined })
    steps.push({ label: 'Remaining factor after dividing out those roots', math: `${polyText(rest, v)} = 0` })
    const sols = roots.map((r) => ({ rational: r, exact: fmtRational(r), approx: decText(r), mult: 1 }))
    if (degree(rest) === 2) {
      const l2 = rest.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1n)
      const Q2 = rest.map((c) => c.mul(new Rational(l2)))
      const w = quadraticWork(Q2, v, steps)
      if (!w.roots.length) out.notes.push('The remaining quadratic factor has no real roots, so the other solutions are complex (not real).')
      w.roots.forEach((r) => sols.push(r.r ? { rational: r.r, exact: fmtRational(r.r), approx: decText(r.r), mult: r.mult } : { value: r.value, exact: r.exact, approx: formatDecimal(r.value, 12).text.replace('-', '−'), mult: 1 }))
    } else if (degree(rest) === 1) {
      const r = rest[0].neg().div(rest[1])
      steps.push({ label: 'Solve the remaining linear factor', math: `${v} = ${fmtRational(r)}` })
      sols.push({ rational: r, exact: fmtRational(r), approx: decText(r), mult: 1 })
    } else if (degree(rest) > 2) {
      out.notes.push(`The remaining degree-${degree(rest)} factor has no rational roots; its other roots were not computed, so this list may be incomplete.`)
      steps.push({ label: 'Remaining roots are not computed', math: `${polyText(rest, v)} = 0`, note: 'Only rational roots are found for cubic and higher equations.' })
    }
    out.solutions = sols
    if (out.completeness === 'partial') out.completeness = 'answer-only'
  }

  // Merge repeated rationals, sort ascending.
  const num = (s) => (s.rational ? s.rational.toNumber() : s.value.toNumber())
  const merged = []
  for (const s of out.solutions) {
    const hit = s.rational && merged.find((m) => m.rational && m.rational.eq(s.rational))
    if (hit) hit.mult += s.mult; else merged.push({ ...s })
  }
  out.solutions = merged.sort((a, b) => num(a) - num(b))

  // Verify every root against the original equation.
  out.verification = out.solutions.map((s) => {
    if (s.rational) {
      const l = peval(Lp, s.rational), r = peval(Rp, s.rational)
      return { x: s.exact, left: fmtRational(l), right: fmtRational(r), ok: l.eq(r), exact: true }
    }
    const ev = (p) => p.reduceRight((acc, c) => acc.mul(s.value).plus(new D(c.n.toString()).div(c.d.toString())), new D(0))
    const l = ev(Lp), r = ev(Rp)
    const tol = D.max(1, l.abs(), r.abs()).mul('1e-25')
    const show = (d) => (d.abs().lt('1e-25') ? '0' : minus(formatDecimal(d, 10).text))
    return { x: s.approx, left: show(l), right: show(r), ok: l.minus(r).abs().lte(tol), exact: false }
  })
  if (out.verification.some((c) => !c.ok)) throw new MathError('Internal check failed: a computed root does not satisfy the equation. Please report this equation as a bug.')
  steps.push({ label: out.verification.every((c) => c.exact) ? 'Check: substitute each solution into the original equation (exact arithmetic)' : 'Check: substitute each solution into the original equation (40-digit decimal arithmetic)',
    math: out.verification.map((c) => `${v} = ${c.x}:  ${c.left} ${c.exact ? '=' : '≈'} ${c.right}  ✓`).join('\n') })
  const labelMult = (s) => (s.mult > 1 ? ' (repeated root)' : '')
  out.status = 'solved'
  out.resultText = out.solutions.map((s) => `${v} = ${s.exact}${s.rational || s.exact === s.approx ? (s.rational && !s.rational.isInt() ? ` (= ${s.approx})` : '') : ` ≈ ${s.approx}`}${labelMult(s)}`).join(',  ')
  if (steps.length) steps[steps.length - 1].final = true
  return out
}

// Factor a polynomial over the rationals using rational roots. coeffs: Rational[] ascending.
export function factorRational(coeffs, v = 'x') {
  const P = trim(coeffs)
  const lcm = P.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1n)
  const { roots, rest } = rationalRoots(P.map((c) => c.mul(new Rational(lcm)).n))
  // P = k * prod(x - r) * rest, where rest keeps whatever leading coefficient is left over
  let k = new Rational(1, lcm)
  const factors = []
  for (const r of roots) {
    // (x - p/q) = (qx - p) / q
    k = k.mul(new Rational(1, r.d))
    const lin = [r.n === 0n ? R0 : new Rational(-r.n), new Rational(r.d)]
    factors.push(`(${polyText(lin, v)})`)
  }
  let restText = ''
  if (degree(rest) >= 1) restText = `(${polyText(rest, v)})`
  else k = k.mul(rest[0])
  const kText = k.eq(1) ? '' : k.eq(-1) ? '−' : k.isInt() ? fmtRational(k) : `(${fmtRational(k)})`
  const body = [...factors, restText].filter(Boolean)
  const grouped = {}
  body.forEach((f) => { grouped[f] = (grouped[f] || 0) + 1 })
  const text = kText + Object.entries(grouped).map(([f, n]) => (n > 1 ? f + sup(n) : f)).join('')
  const complete = degree(rest) < 1 || (degree(rest) === 2 && (() => { const [c, b, a] = rest; const dd = b.mul(b).sub(a.mul(c).mul(new Rational(4))); return dd.isNeg() || !(dd.d === 1n && isqrt(dd.n) ** 2n === dd.n) })())
  return { text: text || fmtRational(k), complete, rootsFound: roots.length }
}
