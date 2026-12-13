import { useEffect, useRef, useState } from 'react'
import { BookOpen, RotateCw, X, Check, ScanText } from 'lucide-react'
import { useOcr } from './useOcr.js'
import { validateImageFile, lineCount } from './ocrText.js'
import { prepareImage } from './imageTools.js'

const SYMBOLS = ['²', '√', '×', '÷', '^', '(', ')', 'π', '=', '−']
const NO_CROP = { top: 0, right: 0, bottom: 0, left: 0 }

// Scan → (rotate/crop) → recognise → REVIEW & EDIT → confirm. Nothing is solved automatically.
export default function OcrPanel({ onConfirm }) {
  const ocr = useOcr()
  const [file, setFile] = useState(null)
  const [url, setUrl] = useState('')
  const [rotation, setRotation] = useState(0)
  const [crop, setCrop] = useState(NO_CROP)
  const [showCrop, setShowCrop] = useState(false)
  const [text, setText] = useState(null) // recognised text under review (null = nothing yet)
  const [loaded, setLoaded] = useState(false)
  const area = useRef(null)

  useEffect(() => { // object URLs are revoked when replaced and on unmount
    if (!file) { setUrl(''); return undefined }
    const u = URL.createObjectURL(file); setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  function choose(f) {
    ocr.reset(); setText(null); setLoaded(false); setRotation(0); setCrop(NO_CROP); setShowCrop(false)
    const problem = validateImageFile(f)
    if (problem) { setFile(null); ocr.setError(problem); return }
    setFile(f)
  }
  function remove() { ocr.cancel(); ocr.reset(); setFile(null); setText(null); setLoaded(false) }
  async function read() {
    let image = file
    try { image = await prepareImage(file, { rotation, crop }) } catch { image = file }
    const result = await ocr.recognize(image)
    if (result !== null) { setText(result); setLoaded(false) }
  }
  function insertSymbol(s) {
    const el = area.current; if (!el) return
    const a = el.selectionStart, b = el.selectionEnd
    setText((t) => t.slice(0, a) + s + t.slice(b))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + s.length, a + s.length) })
  }
  const lines = lineCount(text)
  const busy = ocr.status === 'running'
  const rotated = rotation % 180 !== 0

  return <div className="photo-upload ocr-panel">
    <label className="photo-drop" htmlFor="problem-photo">
      <span className="photo-icon"><ScanText size={18}/></span>
      <span><b>Scan a math problem</b><small>Upload a photo or screenshot · PNG, JPG, WEBP, BMP · max 8 MB</small></span>
      <span className="photo-action">{file ? 'Change image' : 'Choose image'}</span>
    </label>
    <input id="problem-photo" type="file" accept="image/png,image/jpeg,image/webp,image/bmp" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
    {ocr.error && <div className="inline-error" role="alert">{ocr.error}</div>}
    {file && url && <div className="ocr-stage">
      <div className={`ocr-frame ${rotated ? 'turned' : ''}`}>
        <img className="photo-preview" src={url} alt="Uploaded math problem preview" onLoad={() => setLoaded(true)}
          style={{ transform: `rotate(${rotation}deg)`, clipPath: `inset(${crop.top}% ${crop.right}% ${crop.bottom}% ${crop.left}%)` }} />
      </div>
      <div className="ocr-actions">
        <button type="button" onClick={() => setRotation((r) => (r + 90) % 360)} disabled={busy}><RotateCw size={14} aria-hidden="true"/> Rotate</button>
        <button type="button" onClick={() => setShowCrop((v) => !v)} aria-expanded={showCrop} disabled={busy}>Crop</button>
        <button type="button" className="primary" onClick={read} disabled={busy || !loaded}>{busy ? 'Reading…' : text === null ? 'Read text' : 'Read again'}</button>
        <button type="button" onClick={remove} aria-label="Remove image"><X size={14} aria-hidden="true"/></button>
      </div>
      {showCrop && <fieldset className="crop-controls"><legend>Trim edges (% removed)</legend>
        {['top', 'right', 'bottom', 'left'].map((side) => <label key={side}>{side}
          <input type="range" min="0" max="45" value={crop[side]} onChange={(e) => setCrop({ ...crop, [side]: Number(e.target.value) })} aria-label={`Crop ${side}`} /></label>)}
      </fieldset>}
    </div>}
    {busy && <div className="ocr-progress" role="status"><span>Reading image… {ocr.progress}%</span><div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={ocr.progress}><i style={{ width: `${ocr.progress}%` }}/></div>
      <button type="button" className="link-btn" onClick={ocr.cancel}>Cancel</button></div>}
    {text !== null && !busy && <div className="ocr-review">
      <label className="field-label" htmlFor="ocr-text">Recognised text — check every symbol before continuing</label>
      <textarea id="ocr-text" ref={area} value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(5, Math.max(2, lines + 1))} spellCheck="false" />
      <div className="symbol-row" role="group" aria-label="Insert a symbol">{SYMBOLS.map((s) => <button type="button" key={s} onClick={() => insertSymbol(s)} aria-label={`Insert ${s}`}>{s}</button>)}</div>
      <p className="hint">Text recognition can misread exponents, fractions, minus signs and handwriting. Correct anything wrong, then load it into the solver. It will <b>not</b> be solved until you press <i>Solve problem</i>.</p>
      {lines > 1 && <div className="inline-error" role="alert">The solver handles one problem at a time. Keep a single line.</div>}
      <button type="button" className="solve-btn confirm-btn" disabled={!text.trim() || lines !== 1} onClick={() => { onConfirm(text.trim()); setText(null) }}><Check size={15}/> Confirm and load into solver</button>
    </div>}
  </div>
}
