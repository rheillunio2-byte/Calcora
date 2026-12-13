// Calcora math engine.
// A small hand-written parser (no eval, no general-purpose expression library) that only
// accepts the syntax Calcora supports, plus two evaluation backends:
//   * decimal backend – 40-digit decimal arithmetic for the calculator and solver steps
//   * number backend  – fast double-precision evaluation used only for graphing
import Decimal from 'decimal.js'

export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })
const PI = D.acos(-1)

export class MathError extends Error {
  constructor(message) { super(message); this.name = 'MathError' }
}

export const LIMITS = { maxLength: 300, maxDepth: 40, maxNodes: 500, maxFactorial: 1000 }

// name -> [minArgs, maxArgs]
export const FUNCTIONS = {
  sin: [1, 1], cos: [1, 1], tan: [1, 1], asin: [1, 1], acos: [1, 1], atan: [1, 1],
  sqrt: [1, 1], cbrt: [1, 1], root: [2, 2], abs: [1, 1], ln: [1, 1], log: [1, 2],
  exp: [1, 1], floor: [1, 1], ceil: [1, 1], round: [1, 2]
}
export const CONSTANTS = ['pi', 'e', 'ans']

/* ------------------------------------------------------------------ input */

export function normalizeInput(input) {
  return String(input ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
    .replace(/π/g, ' pi ')
    .replace(/²/g, '^2').replace(/³/g, '^3')
    .replace(/√\s*\(/g, 'sqrt(').replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)')
}

function tokenize(src, names) {
  const sorted = [...names].sort((a, b) => b.length - a.length)
  const tokens = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) { i++; continue }
    const num = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(src.slice(i))
    if (num) { tokens.push({ t: 'num', v: num[0], pos: i }); i += num[0].length; continue }
    if (/[a-z]/i.test(c)) {
      const word = /^[a-z]+/i.exec(src.slice(i))[0]
      let rest = word.toLowerCase()
      let offset = 0
      while (rest) {
        const hit = sorted.find((n) => rest.startsWith(n))
        if (!hit) throw new MathError(unknownName(word, names))
        tokens.push({ t: 'id', v: hit, pos: i + offset })
        rest = rest.slice(hit.length); offset += hit.length
      }
      i += word.length; continue
    }
    if ('+-*/^!%(),'.includes(c)) { tokens.push({ t: 'op', v: c, pos: i }); i++; continue }
    if (c === '=') throw new MathError('This looks like an equation. Use the Smart Solver to solve equations.')
    throw new MathError(`Unexpected character "${c}".`)
  }
  return tokens
}

function unknownName(word, names) {
  if (word.toLowerCase() === 'x' || (word.length === 1 && !names.includes(word.toLowerCase()))) {
    return `"${word}" is a variable. Variables work in the Smart Solver and Graph tabs, not in the calculator.`
  }
  return `Unknown name "${word}". Supported functions: ${Object.keys(FUNCTIONS).join(', ')}.`
}

/* ----------------------------------------------------------------- parser */

// ctx: { symbols: string[], ans: boolean, constants: boolean }
export function parse(input, ctx = {}) {
  const symbols = ctx.symbols || []
  const src = normalizeInput(input).trim()
  if (!src) throw new MathError('Enter a mathematical expression to calculate.')
  if (src.length > LIMITS.maxLength) throw new MathError(`Expression is too long (limit ${LIMITS.maxLength} characters).`)
  const constNames = ctx.constants === false ? [] : CONSTANTS.filter((c) => !symbols.includes(c))
  const tokens = tokenize(src, [...Object.keys(FUNCTIONS), ...constNames, ...symbols])
  let p = 0, depth = 0, nodes = 0
  const peek = () => tokens[p]
  const isOp = (v) => tokens[p] && tokens[p].t === 'op' && tokens[p].v === v
  const mk = (n) => { if (++nodes > LIMITS.maxNodes) throw new MathError('Expression is too complex.'); return n }
  const enter = () => { if (++depth > LIMITS.maxDepth) throw new MathError('Expression is nested too deeply.') }
  const leave = () => { depth-- }
  const startsPrimary = (t) => t && (t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '('))

  function expr() {
    enter()
    let left = term()
    while (isOp('+') || isOp('-')) {
      const op = tokens[p++].v
      left = mk({ type: 'bin', op, left, right: term() })
    }
    leave()
    return left
  }
  function term() {
    let left = unary()
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = tokens[p++].v
        left = mk({ type: 'bin', op, left, right: unary() })
      } else if (startsPrimary(peek())) {
        if (tokens[p - 1].t === 'num' && peek().t === 'num') throw new MathError(`Missing operator between ${tokens[p - 1].v} and ${peek().v}.`)
        left = mk({ type: 'bin', op: '*', implicit: true, left, right: unary() })
      } else return left
    }
  }
  function unary() {
    if (isOp('-') || isOp('+')) {
      const op = tokens[p++].v
      enter(); const arg = unary(); leave()
      return mk({ type: 'unary', op, arg })
    }
    return power()
  }
  function power() {
    const base = postfix()
    if (isOp('^')) { p++; return mk({ type: 'bin', op: '^', left: base, right: unary() }) }
    return base
  }
  function postfix() {
    let e = primary()
    for (;;) {
      if (isOp('!')) { p++; e = mk({ type: 'fact', arg: e }) }
      else if (isOp('%')) { p++; e = mk({ type: 'pct', arg: e }) }
      else return e
    }
  }
  function primary() {
    const t = tokens[p]
    if (!t) throw new MathError('Expression is incomplete. Add a number or "(" after the last operator.')
    if (t.t === 'num') { p++; return mk({ type: 'num', value: t.v }) }
    if (t.t === 'op' && t.v === '(') {
      p++; enter()
      const inner = expr()
      if (!isOp(')')) throw new MathError('Missing closing parenthesis ")".')
      p++; leave()
      return mk({ type: 'paren', inner })
    }
    if (t.t === 'id') {
      p++
      if (FUNCTIONS[t.v]) {
        if (!isOp('(')) throw new MathError(`${t.v} needs parentheses, for example ${t.v}(30).`)
        p++; enter()
        const args = []
        if (!isOp(')')) { do { args.push(expr()) } while (isOp(',') && ++p) }
        if (!isOp(')')) throw new MathError(`Missing closing parenthesis for ${t.v}(…).`)
        p++; leave()
        const [min, max] = FUNCTIONS[t.v]
        if (args.length < min || args.length > max) throw new MathError(`${t.v} expects ${min === max ? min : `${min}–${max}`} argument(s).`)
        return mk({ type: 'fn', name: t.v, args })
      }
      if (t.v === 'ans') {
        if (!ctx.ans) throw new MathError('There is no previous answer yet.')
        return mk({ type: 'const', name: 'ans' })
      }
      if (t.v === 'pi' || t.v === 'e') return mk({ type: 'const', name: t.v })
      return mk({ type: 'sym', name: t.v })
    }
    if (t.v === ')') throw new MathError('Unmatched closing parenthesis ")".')
    throw new MathError(`Unexpected "${t.v}".`)
  }

  const ast = expr()
  if (p < tokens.length) {
    const t = tokens[p]
    throw new MathError(t.v === ')' ? 'Unmatched closing parenthesis ")".' : `Unexpected "${t.v}".`)
  }
  return ast
}

export function collectSymbols(ast, out = new Set()) {
  if (ast.type === 'sym') out.add(ast.name)
  for (const k of ['left', 'right', 'arg', 'inner']) if (ast[k]) collectSymbols(ast[k], out)
  if (ast.args) ast.args.forEach((a) => collectSymbols(a, out))
  return out
}

/* -------------------------------------------------------------- evaluator */

export function evalNode(n, B, env = {}) {
  switch (n.type) {
    case 'num': return B.num(n.value)
    case 'val': return n.value // pre-computed value (used by the step generator)
    case 'const': return B.constant(n.name, env)
    case 'sym': return B.symbol(n.name, env)
    case 'paren': return evalNode(n.inner, B, env)
    case 'unary': { const v = evalNode(n.arg, B, env); return n.op === '-' ? B.neg(v) : v }
    case 'fact': return B.fact(evalNode(n.arg, B, env))
    case 'pct': return B.div(evalNode(n.arg, B, env), B.num('100'))
    case 'fn': return B.fn(n.name, n.args.map((a) => evalNode(a, B, env)), env)
    case 'bin': {
      if ((n.op === '+' || n.op === '-') && n.right.type === 'pct') {
        // "200 + 10%" means 200 + 10% of 200, as on a handheld calculator.
        const a = evalNode(n.left, B, env), b = evalNode(n.right.arg, B, env)
        const part = B.mul(a, B.div(b, B.num('100')))
        return n.op === '+' ? B.add(a, part) : B.sub(a, part)
      }
      const l = evalNode(n.left, B, env), r = evalNode(n.right, B, env)
      return { '+': B.add, '-': B.sub, '*': B.mul, '/': B.div, '^': B.pow }[n.op](l, r)
    }
    default: throw new MathError('Unsupported expression.')
  }
}

const finite = (x) => {
  if (x.isNaN()) throw new MathError('That calculation has no defined result.')
  if (!x.isFinite()) throw new MathError('The result is too large to represent.')
  return x
}

export function decimalBackend(angleMode = 'DEG') {
  const toRad = (x) => {
    let r = x.mod(360)
    if (r.isNeg()) r = r.plus(360)
    return r
  }
  const snap = (out, rad) => (out.abs().lt('1e-30') && rad.abs().gt('1e-10') ? new D(0) : out)
  function trig(name, x) {
    let rad = x
    if (angleMode === 'DEG') {
      const r = toRad(x)
      const quarter = r.mod(90).isZero() ? r.div(90).toNumber() : null
      if (quarter !== null) {
        if (name === 'sin') return new D([0, 1, 0, -1][quarter])
        if (name === 'cos') return new D([1, 0, -1, 0][quarter])
        if (quarter % 2 === 1) throw new MathError('tan is undefined at this angle (90° + k·180°).')
        return new D(0)
      }
      rad = r.mul(PI).div(180)
    }
    if (name === 'tan') { // decimal.js' own tan is inaccurate near π/2, so use sin ÷ cos
      const c = snap(D.cos(rad), rad)
      if (c.isZero()) throw new MathError('tan is undefined at this angle.')
      return snap(D.sin(rad), rad).div(c)
    }
    return snap(D[name](rad), rad)
  }
  const inv = (name, x) => {
    if (name !== 'atan' && x.abs().gt(1)) throw new MathError(`${name} is only defined for values from −1 to 1.`)
    const r = D[name](x)
    return angleMode === 'DEG' ? r.mul(180).div(PI) : r
  }
  return {
    num: (s) => finite(new D(s)),
    constant: (name, env) => (name === 'pi' ? PI : name === 'e' ? D.exp(1) : new D(env.ans)),
    symbol: (name, env) => {
      if (env.vars && name in env.vars) return new D(env.vars[name])
      throw new MathError(`Unknown name "${name}".`)
    },
    neg: (a) => a.neg(),
    add: (a, b) => finite(a.plus(b)),
    sub: (a, b) => finite(a.minus(b)),
    mul: (a, b) => finite(a.mul(b)),
    div: (a, b) => { if (b.isZero()) throw new MathError('Cannot divide by zero.'); return finite(a.div(b)) },
    pow: (a, b) => {
      if (a.isZero() && b.isZero()) throw new MathError('0 to the power 0 is undefined.')
      if (a.isZero() && b.isNeg()) throw new MathError('Cannot divide by zero.')
      if (a.isNeg() && !b.isInteger()) throw new MathError('A negative number raised to a fractional power has no real result. For odd roots use cbrt(x) or root(x, n).')
      if (b.abs().gt(1e6) && !a.abs().eq(1) && !a.isZero()) throw new MathError('The exponent is too large.')
      return finite(a.pow(b))
    },
    fact: (a) => {
      if (!a.isInteger() || a.isNeg() || a.gt(LIMITS.maxFactorial)) throw new MathError(`Factorial needs a whole number from 0 to ${LIMITS.maxFactorial}.`)
      let v = new D(1)
      for (let i = 2; i <= a.toNumber(); i++) v = v.mul(i)
      return finite(v)
    },
    fn: (name, a) => {
      const x = a[0]
      switch (name) {
        case 'sin': case 'cos': case 'tan': return trig(name, x)
        case 'asin': case 'acos': case 'atan': return inv(name, x)
        case 'sqrt': if (x.isNeg()) throw new MathError('The square root of a negative number is not real.'); return x.sqrt()
        case 'cbrt': return x.cbrt()
        case 'root': {
          const n = a[1]
          if (!n.isInteger() || n.isZero()) throw new MathError('The root index must be a non-zero whole number.')
          if (x.isNeg() && n.mod(2).isZero()) throw new MathError('An even root of a negative number is not real.')
          if (n.eq(2)) return x.sqrt()
          const r = D.pow(x.abs(), new D(1).div(n.abs()))
          const signed = x.isNeg() ? r.neg() : r
          return n.isNeg() ? new D(1).div(signed) : signed
        }
        case 'abs': return x.abs()
        case 'ln': if (x.lte(0)) throw new MathError('ln is only defined for positive numbers.'); return x.ln()
        case 'log': {
          if (x.lte(0)) throw new MathError('log is only defined for positive numbers.')
          if (a.length === 1) return x.log(10)
          if (a[1].lte(0) || a[1].eq(1)) throw new MathError('The logarithm base must be positive and not 1.')
          return x.ln().div(a[1].ln())
        }
        case 'exp': return finite(x.exp())
        case 'floor': return x.floor()
        case 'ceil': return x.ceil()
        case 'round': return x.toDecimalPlaces(a[1] ? a[1].toNumber() : 0, D.ROUND_HALF_UP)
        default: throw new MathError(`Unknown function ${name}.`)
      }
    }
  }
}

// Fast double-precision backend for graphing: never throws, returns NaN outside the domain.
export function numberBackend(angleMode = 'RAD') {
  const k = angleMode === 'DEG' ? Math.PI / 180 : 1
  const fact = (n) => { if (!Number.isInteger(n) || n < 0 || n > 170) return NaN; let v = 1; for (let i = 2; i <= n; i++) v *= i; return v }
  return {
    num: (s) => Number(s),
    constant: (name, env) => (name === 'pi' ? Math.PI : name === 'e' ? Math.E : Number(env.ans)),
    symbol: (name, env) => env.vars[name],
    neg: (a) => -a, add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b,
    pow: (a, b) => (a < 0 && !Number.isInteger(b) ? NaN : Math.pow(a, b)),
    fact,
    fn: (name, a) => {
      const x = a[0]
      switch (name) {
        case 'sin': return Math.sin(x * k)
        case 'cos': return Math.cos(x * k)
        case 'tan': return Math.tan(x * k)
        case 'asin': return Math.asin(x) / k
        case 'acos': return Math.acos(x) / k
        case 'atan': return Math.atan(x) / k
        case 'sqrt': return Math.sqrt(x)
        case 'cbrt': return Math.cbrt(x)
        case 'root': return x < 0 ? (a[1] % 2 !== 0 ? -Math.pow(-x, 1 / a[1]) : NaN) : Math.pow(x, 1 / a[1])
        case 'abs': return Math.abs(x)
        case 'ln': return Math.log(x)
        case 'log': return a.length === 1 ? Math.log10(x) : Math.log(x) / Math.log(a[1])
        case 'exp': return Math.exp(x)
        case 'floor': return Math.floor(x)
        case 'ceil': return Math.ceil(x)
        case 'round': { const m = Math.pow(10, a[1] || 0); return Math.round(x * m) / m }
        default: return NaN
      }
    }
  }
}

/* ------------------------------------------------------------- formatting */

export function formatDecimal(d, digits = 14) {
  d = new D(d)
  if (d.isZero()) return { text: '0', rounded: false, full: '0' }
  const exp = d.e
  const full = d.toSignificantDigits(30)
  if (d.isInteger() && exp < 21) return { text: d.toFixed(), rounded: false, full: d.toFixed() }
  const sig = d.toSignificantDigits(digits)
  const rounded = d.minus(sig).abs().gt(d.abs().mul('1e-30'))
  const text = sig.e >= 21 || sig.e < -9 ? sig.toExponential().replace('e+', 'e') : sig.toFixed()
  const fullText = full.e >= 21 || full.e < -9 ? full.toExponential().replace('e+', 'e') : full.toFixed()
  return { text, rounded, full: fullText }
}

export function evaluate(expression, { angleMode = 'DEG', ans = null } = {}) {
  const ast = parse(expression, { ans: ans !== null && ans !== undefined && ans !== '' })
  const value = evalNode(ast, decimalBackend(angleMode), { ans })
  return { value, ...formatDecimal(value) }
}

// Returns f(x) in double precision for graphing; throws MathError only for invalid syntax.
export function compileGraphFunction(expression, angleMode = 'RAD') {
  const ast = parse(expression, { symbols: ['x'], ans: false })
  const B = numberBackend(angleMode)
  const vars = { x: 0 }
  const env = { vars }
  return (x) => { vars.x = x; return evalNode(ast, B, env) }
}

export function displayExpression(s) {
  return String(s).replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−')
}
