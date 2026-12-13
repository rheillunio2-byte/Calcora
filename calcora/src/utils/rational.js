// Exact rational numbers backed by BigInt. Used by the equation solver so that
// coefficients, discriminants and roots are exact (no floating-point drift).
const abs = (a) => (a < 0n ? -a : a)
const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a }

export class Rational {
  constructor(n, d = 1n) {
    n = BigInt(n); d = BigInt(d)
    if (d === 0n) throw new Error('Zero denominator')
    if (d < 0n) { n = -n; d = -d }
    const g = gcd(n, d) || 1n
    this.n = n / g
    this.d = d / g
  }
  static from(v) { return v instanceof Rational ? v : new Rational(v) }
  // Exact conversion from a decimal literal such as "0.25" or "1.5e-3".
  static fromDecimalString(s) {
    const m = /^(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i.exec(String(s).trim())
    if (!m || (!m[1] && !m[2])) throw new Error(`Not a number: ${s}`)
    const frac = m[2] || ''
    let n = BigInt((m[1] || '0') + frac)
    let exp = (m[3] ? parseInt(m[3], 10) : 0) - frac.length
    if (Math.abs(exp) > 400) throw new Error('Number is too large for the equation solver.')
    return exp >= 0 ? new Rational(n * 10n ** BigInt(exp)) : new Rational(n, 10n ** BigInt(-exp))
  }
  add(o) { o = Rational.from(o); return new Rational(this.n * o.d + o.n * this.d, this.d * o.d) }
  sub(o) { o = Rational.from(o); return new Rational(this.n * o.d - o.n * this.d, this.d * o.d) }
  mul(o) { o = Rational.from(o); return new Rational(this.n * o.n, this.d * o.d) }
  div(o) { o = Rational.from(o); if (o.n === 0n) throw new Error('Division by zero'); return new Rational(this.n * o.d, this.d * o.n) }
  neg() { return new Rational(-this.n, this.d) }
  abs() { return new Rational(abs(this.n), this.d) }
  pow(k) {
    let r = new Rational(1), b = this
    for (let i = 0; i < k; i++) r = r.mul(b)
    return r
  }
  isZero() { return this.n === 0n }
  isNeg() { return this.n < 0n }
  isInt() { return this.d === 1n }
  eq(o) { o = Rational.from(o); return this.n === o.n && this.d === o.d }
  cmp(o) { o = Rational.from(o); const l = this.n * o.d, r = o.n * this.d; return l < r ? -1 : l > r ? 1 : 0 }
  toNumber() { return Number(this.n) / Number(this.d) }
  toString() { return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}` }
  // Exact decimal expansion when it terminates, otherwise rounded to `digits` places.
  toDecimalString(digits = 12) {
    const neg = this.n < 0n
    let n = abs(this.n)
    const whole = n / this.d
    let rem = n % this.d
    if (rem === 0n) return (neg ? '-' : '') + whole
    let out = '', i = 0
    while (rem !== 0n && i < digits) { rem *= 10n; out += rem / this.d; rem %= this.d; i++ }
    const exact = rem === 0n
    return (neg ? '-' : '') + whole + '.' + out + (exact ? '' : '…')
  }
}

export { gcd }
// Integer square root (floor) for non-negative BigInt.
export function isqrt(n) {
  if (n < 0n) throw new Error('negative')
  if (n < 2n) return n
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2))
  while (true) {
    const y = (x + n / x) >> 1n
    if (y >= x) return x
    x = y
  }
}
