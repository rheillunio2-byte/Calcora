import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, X, ZoomIn, ZoomOut, Maximize2, Activity } from 'lucide-react'
import { compileAll, sampleSegments, niceStep, zoomView, tableOfValues, fmtNum, MAX_FUNCTIONS } from '../../utils/graph.js'
import { MathError } from '../../utils/engine.js'

const COLORS = ['#a38aff', '#34c997', '#f0a43c', '#ff6b8b']
const PRESETS = ['sin(x)', 'x^2 - 4', 'x^3 - 3x', '1/x', 'sqrt(x)', 'abs(x - 2)', 'e^x']
const homeView = (w, h) => { const half = 10; const ratio = h && w ? h / w : 0.65; return { xmin: -half, xmax: half, ymin: -half * ratio, ymax: half * ratio } }

function draw(canvas, size, view, fns, dpr, trace, frac = 1) {
  const ctx = canvas.getContext?.('2d'); if (!ctx) return
  const css = getComputedStyle(canvas)
  const col = (n, d) => css.getPropertyValue(n).trim() || d
  const { w, h } = size
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h)
  const X = (x) => ((x - view.xmin) / (view.xmax - view.xmin)) * w, Y = (y) => h - ((y - view.ymin) / (view.ymax - view.ymin)) * h
  const sx = niceStep(view.xmax - view.xmin, w / 90), sy = niceStep(view.ymax - view.ymin, h / 70)
  ctx.font = '11px "DM Mono", monospace'; ctx.lineWidth = 1
  const ox = Math.min(Math.max(X(0), 0), w), oy = Math.min(Math.max(Y(0), 0), h)
  for (let x = Math.ceil(view.xmin / sx) * sx; x <= view.xmax; x += sx) {
    ctx.strokeStyle = col('--line', '#333'); ctx.beginPath(); ctx.moveTo(X(x), 0); ctx.lineTo(X(x), h); ctx.stroke()
    if (Math.abs(x) > sx / 2) { ctx.fillStyle = col('--muted', '#999'); ctx.textAlign = 'center'; ctx.fillText(fmtNum(Math.round(x / sx) * sx), X(x), Math.min(oy + 14, h - 4)) }
  }
  for (let y = Math.ceil(view.ymin / sy) * sy; y <= view.ymax; y += sy) {
    ctx.strokeStyle = col('--line', '#333'); ctx.beginPath(); ctx.moveTo(0, Y(y)); ctx.lineTo(w, Y(y)); ctx.stroke()
    if (Math.abs(y) > sy / 2) { ctx.fillStyle = col('--muted', '#999'); ctx.textAlign = ox > w - 40 ? 'right' : 'left'; ctx.fillText(fmtNum(Math.round(y / sy) * sy), ox > w - 40 ? ox - 5 : ox + 5, Y(y) - 3) }
  }
  ctx.strokeStyle = col('--text', '#ccc'); ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(w, oy); ctx.moveTo(ox, 0); ctx.lineTo(ox, h); ctx.stroke()
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w * frac, h); ctx.clip()
  ctx.lineJoin = 'round'; ctx.lineWidth = 2.2; ctx.shadowBlur = 8
  fns.forEach((fn, i) => {
    if (!fn.f) return
    ctx.strokeStyle = COLORS[i % COLORS.length]; ctx.shadowColor = COLORS[i % COLORS.length] + '88'
    for (const seg of sampleSegments(fn.f, view.xmin, view.xmax, view.ymin, view.ymax, Math.min(1200, Math.round(w)))) {
      ctx.beginPath(); seg.forEach(([x, y], k) => (k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke()
    }
  })
  ctx.restore()
  if (trace) { ctx.fillStyle = COLORS[trace.i % COLORS.length]; ctx.beginPath(); ctx.arc(X(trace.x), Y(trace.y), 4.5, 0, 7); ctx.fill() }
}

export default function GraphPanel({ dark }) {
  const [sources, setSources] = useState(['sin(x)', ''])
  const [mode, setMode] = useState('RAD')
  const [size, setSize] = useState({ w: 640, h: 400 })
  const [view, setView] = useState(() => homeView(640, 400))
  const [trace, setTrace] = useState(null)
  const [table, setTable] = useState({ start: '-5', step: '1', count: '11', fn: 0 })
  const fracRef = useRef(1), rafRef = useRef(0)
  const canvasRef = useRef(null), wrapRef = useRef(null), drag = useRef(null), viewRef = useRef(view)
  viewRef.current = view
  const sizeRef = useRef(size), fnsRef = useRef([])
  sizeRef.current = size
  const fns = useMemo(() => compileAll(sources, mode), [sources, mode])
  fnsRef.current = fns
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1

  useEffect(() => {
    const el = wrapRef.current; if (!el) return undefined
    const measure = () => { const w = Math.max(240, Math.round(el.clientWidth)); setSize((s) => (s.w === w ? s : { w, h: Math.round(Math.min(460, Math.max(260, w * 0.62))) })) }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect()
  }, [])
  useEffect(() => { setView((v) => { const ratio = size.h / size.w; const cy = (v.ymin + v.ymax) / 2, hw = (v.xmax - v.xmin) * ratio / 2; return { ...v, ymin: cy - hw, ymax: cy + hw } }) }, [size.w, size.h])

  useEffect(() => { // sweep the curves in left-to-right whenever the functions change (skipped for reduced motion)
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    cancelAnimationFrame(rafRef.current)
    if (reduce || typeof requestAnimationFrame !== 'function') { fracRef.current = 1; return undefined }
    const t0 = performance.now(); fracRef.current = 0
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / 420); fracRef.current = 1 - Math.pow(1 - t, 3)
      const c = canvasRef.current; if (c) draw(c, sizeRef.current, viewRef.current, fnsRef.current, dpr, null, fracRef.current)
      if (t < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [fns, dpr])
  useEffect(() => {
    const c = canvasRef.current; if (!c) return
    c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr)
    draw(c, size, view, fns, dpr, trace, fracRef.current)
  }, [view, fns, size, dark, trace, dpr])

  useEffect(() => { // wheel needs a non-passive listener to stop the page from scrolling while zooming
    const c = canvasRef.current; if (!c) return undefined
    const onWheel = (e) => {
      e.preventDefault()
      const r = c.getBoundingClientRect(); const v = viewRef.current
      const cx = v.xmin + ((e.clientX - r.left) / r.width) * (v.xmax - v.xmin), cy = v.ymax - ((e.clientY - r.top) / r.height) * (v.ymax - v.ymin)
      setView(zoomView(v, e.deltaY > 0 ? 1.15 : 1 / 1.15, cx, cy))
    }
    c.addEventListener('wheel', onWheel, { passive: false }); return () => c.removeEventListener('wheel', onWheel)
  }, [])

  const toWorld = (e) => { const r = canvasRef.current.getBoundingClientRect(); return { x: view.xmin + ((e.clientX - r.left) / r.width) * (view.xmax - view.xmin), y: view.ymax - ((e.clientY - r.top) / r.height) * (view.ymax - view.ymin) } }
  function onDown(e) { canvasRef.current.setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, view } }
  function onMove(e) {
    if (drag.current) {
      const r = canvasRef.current.getBoundingClientRect(), d = drag.current
      const dx = ((e.clientX - d.x) / r.width) * (d.view.xmax - d.view.xmin), dy = ((e.clientY - d.y) / r.height) * (d.view.ymax - d.view.ymin)
      setView({ xmin: d.view.xmin - dx, xmax: d.view.xmax - dx, ymin: d.view.ymin + dy, ymax: d.view.ymax + dy }); return
    }
    const { x } = toWorld(e); const i = fns.findIndex((f) => f.f)
    if (i < 0) return setTrace(null)
    const y = fns[i].f(x); setTrace(Number.isFinite(y) ? { i, x, y } : null)
  }
  const onUp = () => { drag.current = null }
  function onKey(e) {
    const w = view.xmax - view.xmin, h = view.ymax - view.ymin, k = { ArrowLeft: [-0.1 * w, 0], ArrowRight: [0.1 * w, 0], ArrowUp: [0, 0.1 * h], ArrowDown: [0, -0.1 * h] }[e.key]
    if (k) { e.preventDefault(); setView({ xmin: view.xmin + k[0], xmax: view.xmax + k[0], ymin: view.ymin + k[1], ymax: view.ymax + k[1] }) }
    else if (e.key === '+' || e.key === '=') setView(zoomView(view, 1 / 1.25, (view.xmin + view.xmax) / 2, (view.ymin + view.ymax) / 2))
    else if (e.key === '-') setView(zoomView(view, 1.25, (view.xmin + view.xmax) / 2, (view.ymin + view.ymax) / 2))
    else if (e.key === '0') setView(homeView(size.w, size.h))
  }
  const zoom = (f) => setView((v) => zoomView(v, f, (v.xmin + v.xmax) / 2, (v.ymin + v.ymax) / 2))
  const setSrc = (i, v) => setSources((s) => s.map((x, k) => (k === i ? v : x)))

  const active = fns.findIndex((f, i) => f.f && i === Number(table.fn)) >= 0 ? Number(table.fn) : fns.findIndex((f) => f.f)
  const tableResult = useMemo(() => {
    if (active < 0) return { rows: [], error: '' }
    try { return { rows: tableOfValues(fns[active].f, Number(table.start), Number(table.step), Number(table.count)), error: '' } }
    catch (e) { return { rows: [], error: e instanceof MathError ? e.message : 'Invalid table settings.' } }
  }, [fns, active, table])

  return <div className="graph-layout">
    <section className="panel graph-card" aria-labelledby="graph-title">
      <div className="panel-head"><div className="panel-title"><div className="title-icon"><Activity size={17}/></div><div><b id="graph-title">Function graph</b><small>Plot up to {MAX_FUNCTIONS} functions of x</small></div></div>
        <div className="panel-tools" role="group" aria-label="Angle unit for the graph">{['RAD', 'DEG'].map((m) => <button key={m} className={`mode-pill ${mode === m ? 'selected' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div></div>
      <div className="fn-list">{sources.map((src, i) => <div className="fn-row" key={i}>
        <span className="fn-swatch" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true"/>
        <label className="sr-only" htmlFor={`fn-${i}`}>Function {i + 1}</label>
        <span className="fn-label" aria-hidden="true">y =</span>
        <input id={`fn-${i}`} value={src} onChange={(e) => setSrc(i, e.target.value)} placeholder={i ? 'another function of x' : 'e.g. x^2 - 4'} spellCheck="false" aria-invalid={!!fns[i].error} aria-describedby={fns[i].error ? `fn-err-${i}` : undefined} />
        {sources.length > 1 && <button className="icon-btn subtle" onClick={() => setSources((s) => s.filter((_, k) => k !== i))} aria-label={`Remove function ${i + 1}`}><X size={14}/></button>}
        {fns[i].error && <div className="inline-error" id={`fn-err-${i}`} role="alert">{fns[i].error}</div>}
      </div>)}
        {sources.length < MAX_FUNCTIONS && <button className="add-fn" onClick={() => setSources((s) => [...s, ''])}><Plus size={14} aria-hidden="true"/> Add function</button>}
      </div>
      <div className="examples"><span>Examples</span>{PRESETS.map((p) => <button key={p} onClick={() => setSources((s) => { const n = [...s]; const empty = n.findIndex((x) => !x.trim()); n[empty >= 0 ? empty : 0] = p; return n })}>{p}</button>)}</div>
      <div className="graph-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} className="graph-canvas" style={{ width: size.w, height: size.h }} tabIndex={0} role="img"
          aria-label="Interactive graph. Drag to pan, scroll or use plus and minus to zoom, arrow keys to move, 0 to reset. The table of values below lists the same data."
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => { onUp(); setTrace(null) }} onKeyDown={onKey} />
        <div className="graph-tools"><button onClick={() => zoom(1 / 1.4)} aria-label="Zoom in"><ZoomIn size={16}/></button><button onClick={() => zoom(1.4)} aria-label="Zoom out"><ZoomOut size={16}/></button>
          <button onClick={() => setView(homeView(size.w, size.h))} aria-label="Reset view"><Maximize2 size={16}/></button></div>
      </div>
      <div className="trace-readout" aria-live="off">{trace ? <>x = {fmtNum(trace.x)} · y = {fmtNum(trace.y)}</> : 'Hover over the graph to read values.'} <span>View: x {fmtNum(view.xmin)} to {fmtNum(view.xmax)}</span></div>
      <p className="hint">Gaps in a curve are values where the function is undefined (for example 1/x at x = 0). The graph is drawn in standard double precision for speed, unlike the calculator.</p>
    </section>
    <aside className="panel table-card" aria-labelledby="table-title">
      <h3 id="table-title">Table of values</h3>
      {active < 0 ? <p className="hint">Enter a valid function to see its table.</p> : <>
        <div className="table-controls">
          <label>Function<select value={active} onChange={(e) => setTable({ ...table, fn: e.target.value })}>{fns.map((f, i) => f.f && <option key={i} value={i}>y = {f.src}</option>)}</select></label>
          <label>Start x<input value={table.start} onChange={(e) => setTable({ ...table, start: e.target.value })} inputMode="decimal" /></label>
          <label>Step<input value={table.step} onChange={(e) => setTable({ ...table, step: e.target.value })} inputMode="decimal" /></label>
          <label>Rows<input value={table.count} onChange={(e) => setTable({ ...table, count: e.target.value })} inputMode="numeric" /></label>
        </div>
        {tableResult.error ? <div className="inline-error" role="alert">{tableResult.error}</div>
          : <div className="table-scroll"><table><caption className="sr-only">Values of y = {fns[active].src}</caption><thead><tr><th scope="col">x</th><th scope="col">y</th></tr></thead>
            <tbody>{tableResult.rows.map((r, i) => <tr key={i}><td>{fmtNum(r.x)}</td><td className={r.y === null ? 'undef' : ''}>{fmtNum(r.y)}</td></tr>)}</tbody></table></div>}
      </>}
    </aside>
  </div>
}
