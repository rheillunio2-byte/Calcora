import { useCallback, useEffect, useState } from 'react'
import { Activity, Calculator as CalcIcon, Clock3, FunctionSquare, History, Moon, Settings2, Sigma, Sparkles, Sun, Wrench } from 'lucide-react'
import Calculator from './components/Calculator.jsx'
import Solver from './components/Solver.jsx'
import HistoryDrawer from './components/HistoryDrawer.jsx'
import GraphPanel from './features/graph/GraphPanel.jsx'
import ToolsPanel from './features/tools/ToolsPanel.jsx'
import { useHistory } from './hooks/useHistory.js'
import { usePersistentState } from './hooks/usePersistentState.js'

const TABS = [
  { id: 'calculator', label: 'Calculator', icon: FunctionSquare, title: <>Numbers, <em>made simple.</em></>, blurb: 'Standard and scientific calculations with exact decimal arithmetic.' },
  { id: 'solver', label: 'Smart solver', icon: Sparkles, title: <>Solve smarter. <em>Understand more.</em></>, blurb: 'Expressions and equations with verified, step-by-step working.' },
  { id: 'graph', label: 'Graph', icon: Activity, title: <>See the <em>shape of a function.</em></>, blurb: 'Plot functions, zoom, pan and read a table of values.' },
  { id: 'tools', label: 'Tools', icon: Wrench, title: <>Handy tools, <em>done exactly.</em></>, blurb: 'Fractions, ratios, percentages, statistics and polynomials.' }
]

export default function App() {
  const [tab, setTab] = usePersistentState('calcora.tab', 'calculator', (v) => TABS.some((t) => t.id === v))
  const [dark, setDark] = usePersistentState('calcora.dark', true, (v) => typeof v === 'boolean')
  const [angleMode, setAngleMode] = usePersistentState('calcora.angle', 'DEG', (v) => v === 'DEG' || v === 'RAD')
  const [ans, setAns] = useState(null)
  const [showHistory, setShowHistory] = useState(false)
  const [calcSeed, setCalcSeed] = useState(null)
  const [solverSeed, setSolverSeed] = useState(null)
  const history = useHistory()
  const current = TABS.find((t) => t.id === tab) || TABS[0]

  useEffect(() => { // ripple origin for keypad presses
    const down = (e) => { const k = e.target.closest?.('.key,.sci-key'); if (!k) return; const r = k.getBoundingClientRect(); k.style.setProperty('--rx', `${e.clientX - r.left}px`); k.style.setProperty('--ry', `${e.clientY - r.top}px`) }
    window.addEventListener('pointerdown', down); return () => window.removeEventListener('pointerdown', down)
  }, [])
  useEffect(() => { document.documentElement.style.colorScheme = dark ? 'dark' : 'light' }, [dark])
  useEffect(() => {
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const t = TABS[Number(e.key) - 1]
      if (t) { e.preventDefault(); setTab(t.id) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [setTab])

  const onCalcResult = useCallback((expr, r) => {
    setAns({ value: r.value.toString(), text: `${r.rounded ? '≈ ' : ''}${r.text}` })
    history.add('calculator', expr, `${r.rounded ? '≈ ' : ''}${r.text}`)
  }, [history.add])
  const onSolved = useCallback((expr, result) => history.add('solver', expr, result), [history.add])
  const reuse = (item) => {
    const seed = { text: item.expr, n: Date.now() }
    if (item.kind === 'solver') { setSolverSeed(seed); setTab('solver') } else { setCalcSeed(seed); setTab('calculator') }
    setShowHistory(false)
  }

  return <div className={dark ? 'app dark' : 'app light'}>
    <div className="ambient" aria-hidden="true"><i/><i/><i/></div>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sigma size={22}/></div><span>calcora<span className="brand-dot">.</span></span></div>
      <nav aria-label="Main">
        <div className="side-label">Workspace</div>
        {TABS.map((t, i) => <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
          <t.icon size={18} aria-hidden="true"/> {t.label} <span className="nav-shortcut">Alt {i + 1}</span></button>)}
        <button className="nav-item" onClick={() => setShowHistory(true)}><History size={18} aria-hidden="true"/> History <span className="nav-shortcut">{history.items.length || ''}</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="side-label">Preferences</div>
        <button className="nav-item" onClick={() => setAngleMode(angleMode === 'DEG' ? 'RAD' : 'DEG')} aria-label={`Angle mode: ${angleMode}. Switch to ${angleMode === 'DEG' ? 'radians' : 'degrees'}`}><Settings2 size={18} aria-hidden="true"/> Angle mode <span className="nav-shortcut">{angleMode}</span></button>
        <button className="nav-item" onClick={() => setDark(!dark)} aria-label={`Theme: ${dark ? 'dark' : 'light'}. Switch to ${dark ? 'light' : 'dark'}`}>{dark ? <Sun size={18} aria-hidden="true"/> : <Moon size={18} aria-hidden="true"/>} Appearance <span className="nav-shortcut">{dark ? 'Dark' : 'Light'}</span></button>
      </div>
    </aside>

    <main className="main" id="main-content">
      <header className="topbar">
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash" aria-hidden="true">/</span><b>{current.label}</b></div>
        <div className="top-actions">
          <button className="icon-btn" aria-label="Toggle theme" onClick={() => setDark(!dark)}><span className="spin-in" key={String(dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</span></button>
          <button className="icon-btn" aria-label="Open calculation history" onClick={() => setShowHistory(true)}><Clock3 size={18}/></button>
        </div>
      </header>
      <div className="content">
        <section className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> Your mathematical workspace</div><h1>{current.title}</h1><p>{current.blurb}</p></div>
          <div className="heading-chip"><CalcIcon size={15}/> {angleMode === 'DEG' ? 'Degrees' : 'Radians'}</div></section>
        <div className="tab-view" key={tab}>
        {tab === 'calculator' && <Calculator active angleMode={angleMode} setAngleMode={setAngleMode} ans={ans} onResult={onCalcResult} onOpenSolver={() => setTab('solver')} seed={calcSeed} />}
        {tab === 'solver' && <Solver angleMode={angleMode} ans={ans} onSolved={onSolved} seed={solverSeed} />}
        {tab === 'graph' && <GraphPanel dark={dark} />}
        {tab === 'tools' && <ToolsPanel />}
        </div>
        <footer className="footer"><span>© 2026 Calcora. Made for curious minds.</span><span>Exact decimal arithmetic · verified answers</span></footer>
      </div>
    </main>

    <nav className="mobile-nav" aria-label="Main (mobile)">
      {TABS.map((t) => <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}><t.icon size={19} aria-hidden="true"/><span>{t.label.replace('Smart ', '')}</span></button>)}
      <button onClick={() => setShowHistory(true)}><History size={19} aria-hidden="true"/><span>History</span></button>
    </nav>
    {showHistory && <HistoryDrawer items={history.items} onClose={() => setShowHistory(false)} onUse={reuse} onRemove={history.remove} onClear={history.clear} />}
  </div>
}
