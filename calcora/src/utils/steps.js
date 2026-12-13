// Deterministic step-by-step evaluation of an arithmetic expression.
// Every step substitutes the value of exactly one operation that the evaluator itself
// computed, so the steps cannot disagree with the final answer (this is re-checked).
import { D, MathError, parse, evalNode, decimalBackend, formatDecimal, evaluate } from './engine.js'

const sym = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' }
const isLeaf = (n) => n.type === 'num' || n.type === 'val'
const val = (value) => ({ type: 'val', value })
const clone = (n) => JSON.parse(JSON.stringify(n))

function show(n, top = true) {
  switch (n.type) {
    case 'num': return n.value
    case 'val': {
      const t = formatDecimal(n.value).text.replace('-', '−')
      return n.value.isNeg() && !top ? `(${t})` : t
    }
    case 'paren': return `(${show(n.inner, true)})`
    case 'unary': return `${n.op === '-' ? '−' : '+'}${show(n.arg, false)}`
    case 'bin': return n.op === '^' ? `${show(n.left, false)}^${show(n.right, false)}` : `${show(n.left, top)} ${sym[n.op]} ${show(n.right, false)}`
    case 'fn': return `${n.name}(${n.args.map((a) => show(a, true)).join(', ')})`
    case 'fact': return `${show(n.arg, false)}!`
    case 'pct': return `${show(n.arg, false)}%`
    case 'const': return n.name === 'pi' ? 'π' : n.name
    default: return '?'
  }
}

// Rewrites percentages into plain arithmetic. Returns null when that is not safely possible.
function expandPercent(n) {
  if (!n || typeof n !== 'object') return n
  const rec = (x) => {
    if (!x || typeof x !== 'object') return x
    if (Array.isArray(x)) return x.map(rec)
    const o = { ...x }
    for (const k of ['left', 'right', 'arg', 'inner']) if (o[k]) o[k] = rec(o[k])
    if (o.args) o.args = o.args.map(rec)
    if (o.type === 'pct') return { type: 'bin', op: '/', left: o.arg, right: { type: 'num', value: '100' } }
    return o
  }
  let ok = true
  const fix = (x) => {
    if (!x || typeof x !== 'object') return x
    const o = { ...x }
    for (const k of ['left', 'right', 'arg', 'inner']) if (o[k]) o[k] = fix(o[k])
    if (o.args) o.args = o.args.map(fix)
    if (o.type === 'bin' && (o.op === '+' || o.op === '-') && o.right.type === 'pct') {
      const l = o.left.type === 'paren' ? o.left.inner : o.left
      if (l.type !== 'num') { ok = false; return o }
      o.right = { type: 'bin', op: '*', left: clone(l), right: { type: 'bin', op: '/', left: rec(o.right.arg), right: { type: 'num', value: '100' } } }
    }
    return o
  }
  const out = rec(fix(n))
  return ok ? out : null
}

function hasType(n, t) {
  if (!n || typeof n !== 'object') return false
  if (n.type === t) return true
  return ['left', 'right', 'arg', 'inner'].some((k) => n[k] && hasType(n[k], t)) || (n.args || []).some((a) => hasType(a, t))
}

function tidy(n) {
  switch (n.type) {
    case 'paren': { const i = tidy(n.inner); return isLeaf(i) ? i : { ...n, inner: i } }
    case 'unary': {
      const a = tidy(n.arg)
      if (a.type === 'num' && n.op === '-') return val(new D(a.value).neg())
      if (a.type === 'num' && n.op === '+') return a
      return { ...n, arg: a }
    }
    case 'bin': return { ...n, left: tidy(n.left), right: tidy(n.right) }
    case 'fn': return { ...n, args: n.args.map(tidy) }
    case 'fact': return { ...n, arg: tidy(n.arg) }
    default: return n
  }
}

const RANK = { fn: 4, fact: 4, '^': 3, unary: 3, '*': 2, '/': 2, '+': 1, '-': 1 }

function findNext(n, depth = 0, path = [], best = { c: null }, counter = { i: 0 }) {
  const idx = counter.i++
  const ready =
    (n.type === 'bin' && isLeaf(n.left) && isLeaf(n.right)) ||
    (n.type === 'unary' && isLeaf(n.arg)) ||
    (n.type === 'fact' && isLeaf(n.arg)) ||
    (n.type === 'fn' && n.args.every(isLeaf))
  if (ready) {
    const rank = n.type === 'bin' ? RANK[n.op] : RANK[n.type]
    const c = { path, depth, rank, idx }
    const b = best.c
    if (!b || c.depth > b.depth || (c.depth === b.depth && (c.rank > b.rank || (c.rank === b.rank && c.idx < b.idx)))) best.c = c
  }
  const kids = []
  if (n.type === 'paren') kids.push(['inner', n.inner, 1])
  else if (n.type === 'bin') kids.push(['left', n.left, 0], ['right', n.right, 0])
  else if (n.type === 'unary' || n.type === 'fact') kids.push(['arg', n.arg, 0])
  else if (n.type === 'fn') n.args.forEach((a, i) => kids.push([i, a, 1]))
  for (const [k, child, d] of kids) findNext(child, depth + d, [...path, n.type === 'fn' ? ['args', k] : [k]], best, counter)
  return best.c
}

const getAt = (root, path) => path.reduce((n, [k, i]) => (i === undefined ? n[k] : n[k][i]), root)
function replaceAt(root, path, value) {
  if (!path.length) return value
  const copy = { ...root }
  const [[k, i]] = path
  if (i === undefined) copy[k] = replaceAt(root[k], path.slice(1), value)
  else { copy[k] = [...root[k]]; copy[k][i] = replaceAt(root[k][i], path.slice(1), value) }
  return copy
}

const TRIG = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan']

// Returns { steps, complete, note } – never throws for valid expressions.
export function expressionSteps(expression, { angleMode = 'DEG', ans = null } = {}) {
  const parsed = parse(expression, { ans: ans !== null && ans !== '' })
  const final = evaluate(expression, { angleMode, ans })
  const B = decimalBackend(angleMode)
  const env = { ans }
  const fail = (note) => ({ steps: [], complete: false, note })
  let tree = hasType(parsed, 'pct') ? expandPercent(parsed) : parsed
  if (!tree) return fail('A percentage of a longer expression has no unambiguous step-by-step form here, so only the final answer is shown.')
  // Replace constants (π, e, ans) by their values so they behave like numbers.
  const bindConst = (n) => {
    if (n.type === 'const') return val(evalNode(n, B, env))
    const o = { ...n }
    for (const k of ['left', 'right', 'arg', 'inner']) if (o[k]) o[k] = bindConst(o[k])
    if (o.args) o.args = o.args.map(bindConst)
    return o
  }
  const hadConst = hasType(tree, 'const')
  tree = tidy(bindConst(tree))
  const steps = []
  const start = show(parse(expression, { ans: ans !== null && ans !== '' }))
  steps.push({ label: 'Original expression', math: start })
  if (hasType(parsed, 'pct')) steps.push({ label: 'Interpret the percentage (a ± b% means a ± b% of a)', math: show(tree) })
  if (hadConst) steps.push({ label: 'Use the values of the constants', math: show(tree), note: 'Constants such as π are carried with 40-digit precision.' })
  let guard = 0
  while (!isLeaf(tree) && guard++ < 200) {
    const next = findNext(tree)
    if (!next) return fail('This expression could not be broken into steps, so only the final answer is shown.')
    const node = getAt(tree, next.path)
    let result
    try { result = evalNode(node, B, env) } catch (e) { throw e instanceof MathError ? e : new MathError('Calculation failed.') }
    const f = formatDecimal(result)
    const degrees = angleMode === 'DEG' && node.type === 'fn' && TRIG.includes(node.name) ? ' (angles in degrees)' : ''
    const text = show(node)
    tree = tidy(replaceAt(tree, next.path, val(result)))
    steps.push({
      label: `Evaluate ${text}${degrees}`,
      math: show(tree),
      note: f.rounded ? 'Shown rounded to 14 significant digits; the unrounded value is used in later steps.' : undefined
    })
  }
  if (tree.type === 'num') tree = val(new D(tree.value))
  const consistent = tree.type === 'val' && tree.value.minus(final.value).abs().lte(final.value.abs().mul('1e-30'))
  if (!consistent) return fail('The steps could not be verified against the final answer, so only the final answer is shown.')
  if (steps.length === 1) steps[0].note = 'This is already a single number.'
  steps[steps.length - 1].final = true
  return { steps, complete: true }
}
