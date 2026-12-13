import { compileGraphFunction, MathError } from './engine.js'

export const MAX_FUNCTIONS = 4

export function compileAll(sources, angleMode = 'RAD') {
  return sources.map((src, i) => {
    if (!src.trim()) return { src, f: null, error: null }
    try { return { src, f: compileGraphFunction(src, angleMode), error: null } } catch (e) { return { src, f: null, error: e instanceof MathError ? e.message : 'Invalid function.' } }
  })
}

// Samples f over [xmin, xmax] and returns polyline segments in world coordinates.
// Segments are split at undefined points and at jumps (e.g. tan(x), 1/x).
export function sampleSegments(f, xmin, xmax, ymin, ymax, samples = 700) {
  const segs = []
  let cur = []
  let prev = null
  const h = ymax - ymin
  for (let i = 0; i <= samples; i++) {
    const x = xmin + ((xmax - xmin) * i) / samples
    let y
    try { y = f(x) } catch { y = NaN }
    if (!Number.isFinite(y) || Math.abs(y) > 1e12) { if (cur.length > 1) segs.push(cur); cur = []; prev = null; continue }
    if (prev !== null && Math.abs(y - prev) > h * 4) { if (cur.length > 1) segs.push(cur); cur = [] }
    cur.push([x, y]); prev = y
  }
  if (cur.length > 1) segs.push(cur)
  return segs
}

export function niceStep(range, target = 8) {
  const raw = range / target
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  const n = raw / pow
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow
}

export function zoomView(view, factor, cx, cy) {
  const w = (view.xmax - view.xmin) * factor, h = (view.ymax - view.ymin) * factor
  const fx = (cx - view.xmin) / (view.xmax - view.xmin), fy = (cy - view.ymin) / (view.ymax - view.ymin)
  const out = { xmin: cx - w * fx, xmax: cx - w * fx + w, ymin: cy - h * fy, ymax: cy - h * fy + h }
  return out.xmax - out.xmin < 1e-6 || out.xmax - out.xmin > 1e7 ? view : out
}

export function tableOfValues(f, start, step, count = 11) {
  if (![start, step, count].every(Number.isFinite) || step === 0) throw new MathError('Start and step must be numbers (step cannot be 0).')
  if (count < 1 || count > 200) throw new MathError('Choose between 1 and 200 rows.')
  const rows = []
  for (let i = 0; i < count; i++) {
    const x = Math.round((start + step * i) * 1e10) / 1e10
    let y
    try { y = f(x) } catch { y = NaN }
    rows.push({ x, y: Number.isFinite(y) ? y : null })
  }
  return rows
}

export const fmtNum = (n) => (n === null || n === undefined ? 'undefined' : String(Number(n.toPrecision(10))).replace('-', '−'))
