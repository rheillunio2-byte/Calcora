import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react'
import App from '../src/App.jsx'
import { loadHistory, saveHistory, HISTORY_KEY, filterHistory, makeEntry } from '../src/utils/history.js'
import { cleanOcrText, validateImageFile } from '../src/features/ocr/ocrText.js'

const recognizeMock = vi.fn()
const terminateMock = vi.fn(async () => {})
vi.mock('tesseract.js', () => ({ createWorker: vi.fn(async () => ({ recognize: (...a) => recognizeMock(...a), terminate: terminateMock })) }))

beforeEach(() => {
  recognizeMock.mockReset(); terminateMock.mockClear()
  HTMLCanvasElement.prototype.getContext = () => null
  URL.createObjectURL = vi.fn(() => 'blob:test'); URL.revokeObjectURL = vi.fn()
  navigator.clipboard = { writeText: vi.fn(async () => {}) }
})

const input = () => screen.getByLabelText(/^expression/i)
const type = (v) => fireEvent.change(input(), { target: { value: v } })

describe('calculator interactions', () => {
  it('Enter calculates, shows the result and records history', () => {
    render(<App />)
    type('2+3*4'); fireEvent.keyDown(input(), { key: 'Enter' })
    expect(screen.getByText('14', { selector: 'strong' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(HISTORY_KEY)).items[0]).toMatchObject({ expr: '2+3*4', result: '14' })
  })
  it('shows readable errors, not NaN/Infinity', () => {
    render(<App />); type('1/0'); fireEvent.keyDown(input(), { key: 'Enter' })
    expect(screen.getByRole('alert').textContent).toMatch(/divide by zero/i)
  })
  it('Escape clears the expression', () => {
    render(<App />); type('123'); fireEvent.keyDown(input(), { key: 'Escape' }); expect(input().value).toBe('')
  })
  it('keypad buttons build and delete an expression', () => {
    render(<App />)
    for (const l of ['7', 'Multiply', '6']) fireEvent.click(screen.getByRole('button', { name: l }))
    expect(input().value).toBe('7×6')
    fireEvent.click(screen.getByRole('button', { name: 'Delete last character' })); expect(input().value).toBe('7×')
    fireEvent.click(screen.getByRole('button', { name: 'Clear everything' })); expect(input().value).toBe('')
  })
  it('global typing works on the page but never hijacks other fields', () => {
    render(<App />)
    fireEvent.keyDown(document.body, { key: '5' }); expect(input().value).toBe('5')
    fireEvent.keyDown(document.body, { key: '+' }); fireEvent.keyDown(document.body, { key: '2' }); fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByText('7', { selector: 'strong' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Smart solver/ }))
    const box = screen.getByLabelText(/enter your problem/i); box.focus(); fireEvent.keyDown(box, { key: '9' })
    expect(screen.queryByLabelText(/^expression/i)).toBeNull() // calculator is not mounted, nothing intercepted
  })
  it('an operator after = continues from the previous answer', () => {
    render(<App />); type('6*7'); fireEvent.keyDown(input(), { key: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: 'Add' })); expect(input().value).toBe('ans+')
    type('ans+8'); fireEvent.keyDown(input(), { key: 'Enter' }); expect(screen.getByText('50', { selector: 'strong' })).toBeTruthy()
  })
  it('DEG and RAD give different, correct results', () => {
    render(<App />); type('sin(90)'); expect(screen.getByText('1', { selector: 'strong' })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'RAD' })[0]); expect(screen.queryByText('1', { selector: 'strong' })).toBeNull()
  })
})

describe('theme', () => {
  it('toggles and persists', () => {
    const { container, unmount } = render(<App />)
    expect(container.querySelector('.app').className).toContain('dark')
    fireEvent.click(screen.getByRole('button', { name: /Theme: dark/ })); expect(container.querySelector('.app').className).toContain('light')
    expect(localStorage.getItem('calcora.dark')).toBe('false'); unmount()
    const again = render(<App />); expect(again.container.querySelector('.app').className).toContain('light')
  })
})

describe('history', () => {
  it('persists across a remount (page refresh)', () => {
    const a = render(<App />); type('9*9'); fireEvent.keyDown(input(), { key: 'Enter' }); a.unmount()
    render(<App />); fireEvent.click(screen.getAllByRole('button', { name: /history/i })[0])
    expect(within(screen.getByRole('dialog')).getByText('9*9')).toBeTruthy()
  })
  it('search, delete one, reuse, and confirmed clear-all', () => {
    saveHistory([makeEntry('calculator', '1+1', '2', 1), makeEntry('solver', '2x=4', 'x = 2', 2), makeEntry('calculator', '3*3', '9', 3)])
    render(<App />); fireEvent.click(screen.getAllByRole('button', { name: /history/i })[0])
    const dlg = within(screen.getByRole('dialog'))
    fireEvent.change(dlg.getByPlaceholderText(/search/i), { target: { value: '2x' } }); expect(dlg.queryByText('1+1')).toBeNull(); expect(dlg.getByText('2x=4')).toBeTruthy()
    fireEvent.change(dlg.getByPlaceholderText(/search/i), { target: { value: '' } })
    fireEvent.click(dlg.getByRole('button', { name: 'Delete 1+1' })); expect(dlg.queryByText('1+1')).toBeNull()
    fireEvent.click(dlg.getByRole('button', { name: /Clear all/ })); expect(dlg.getByText(/Delete all 2 entries/)).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(HISTORY_KEY)).items).toHaveLength(2) // nothing deleted before confirming
    fireEvent.click(dlg.getByRole('button', { name: /Yes, clear all/ })); expect(JSON.parse(localStorage.getItem(HISTORY_KEY)).items).toHaveLength(0)
  })
  it('reusing a calculator entry puts it back in the input', () => {
    saveHistory([makeEntry('calculator', '12*12', '144')]); render(<App />)
    fireEvent.click(screen.getAllByRole('button', { name: /history/i })[0]); fireEvent.click(screen.getByRole('button', { name: 'Reuse 12*12' }))
    expect(input().value).toBe('12*12')
  })
  it('survives corrupted or outdated stored data', () => {
    for (const bad of ['{not json', 'null', '{"version":1,"items":[]}', '{"version":2,"items":"x"}', '"str"']) {
      localStorage.setItem(HISTORY_KEY, bad); expect(loadHistory()).toEqual([]); expect(() => render(<App />)).not.toThrow(); cleanup2()
    }
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ version: 2, items: [{ expr: 'ok', result: '1', time: 5 }, { expr: 3 }, null, 'x'] }))
    expect(loadHistory()).toHaveLength(1)
    expect(filterHistory([makeEntry('solver', 'a', 'b')], '', 'calculator')).toEqual([])
  })
})
function cleanup2() { document.body.innerHTML = '' }

describe('OCR review workflow', () => {
  const upload = (file) => fireEvent.change(document.getElementById('problem-photo'), { target: { files: [file] } })
  const png = (size = 100) => new File([new Uint8Array(size)], 'p.png', { type: 'image/png' })
  async function openSolver() { render(<App />); fireEvent.click(screen.getAllByRole('button', { name: /Smart solver/ })[0]) }

  it('never solves automatically: recognised text must be reviewed, edited and confirmed', async () => {
    recognizeMock.mockResolvedValue({ data: { text: ' 2x  +  4 = 10 \n' } })
    await openSolver(); upload(png())
    fireEvent.load(await screen.findByAltText(/preview/i))
    fireEvent.click(screen.getByRole('button', { name: /Read text/ }))
    const review = await screen.findByLabelText(/Recognised text/)
    expect(review.value).toBe('2x + 4 = 10')
    expect(screen.queryByText('Complete worked solution')).toBeNull()       // not solved yet
    expect(screen.getByLabelText(/enter your problem/i).value).toBe('')     // not even loaded yet
    fireEvent.change(review, { target: { value: '2x + 4 = 12' } })            // user corrects the OCR
    fireEvent.click(screen.getByRole('button', { name: /Confirm and load/ }))
    expect(screen.getByLabelText(/enter your problem/i).value).toBe('2x + 4 = 12')
    expect(screen.queryByText('Complete worked solution')).toBeNull()       // still not solved
    fireEvent.click(screen.getByRole('button', { name: /Solve problem/ }))
    expect((await screen.findAllByText('x = 4')).length).toBeGreaterThan(0)
    expect(terminateMock).toHaveBeenCalled()                                // worker cleaned up
  })
  it('blocks multi-line OCR output from being confirmed', async () => {
    recognizeMock.mockResolvedValue({ data: { text: '1+1\n2+2' } })
    await openSolver(); upload(png()); fireEvent.load(await screen.findByAltText(/preview/i)); fireEvent.click(screen.getByRole('button', { name: /Read text/ }))
    await screen.findByLabelText(/Recognised text/)
    expect(screen.getByRole('button', { name: /Confirm and load/ }).disabled).toBe(true)
  })
  it('reports recognition failures clearly and cleans up', async () => {
    recognizeMock.mockRejectedValue(new Error('boom'))
    await openSolver(); upload(png()); fireEvent.load(await screen.findByAltText(/preview/i)); fireEvent.click(screen.getByRole('button', { name: /Read text/ }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/boom|Could not/); expect(terminateMock).toHaveBeenCalled()
  })
  it('reports empty recognition results', async () => {
    recognizeMock.mockResolvedValue({ data: { text: '   \n ' } })
    await openSolver(); upload(png()); fireEvent.load(await screen.findByAltText(/preview/i)); fireEvent.click(screen.getByRole('button', { name: /Read text/ }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/No readable text/)
  })
  it('rejects unsupported and oversized files, and revokes preview URLs', async () => {
    await openSolver()
    upload(new File(['x'], 'a.pdf', { type: 'application/pdf' })); expect((await screen.findByRole('alert')).textContent).toMatch(/Unsupported/)
    upload(png(9 * 1024 * 1024)); await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/under 8 MB/))
    upload(png()); await screen.findByAltText(/preview/i); upload(png()); await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalled())
  })
  it('pure helpers', () => {
    expect(cleanOcrText('  3 –  1 \n\n x²  \u0001')).toBe('3 - 1\nx²'); expect(validateImageFile(null)).toBeTruthy()
    expect(validateImageFile(new File(['a'], 'a.png', { type: 'image/png' }))).toBeNull()
  })
})

describe('other tabs render and work', () => {
  it('graph tab validates input and builds a table', () => {
    render(<App />); fireEvent.click(screen.getAllByRole('button', { name: /^Graph/ })[0])
    fireEvent.change(screen.getByLabelText('Function 1'), { target: { value: 'x^2' } })
    const table = screen.getByRole('table'); expect(within(table).getAllByRole('row').length).toBe(12); expect(within(table).getAllByText('25')).toHaveLength(2)
    fireEvent.change(screen.getByLabelText('Function 1'), { target: { value: 'x^2 +' } }); expect(screen.getAllByRole('alert')[0].textContent).toMatch(/incomplete/i)
  })
  it('tools tab computes exact results', () => {
    render(<App />); fireEvent.click(screen.getAllByRole('button', { name: /^Tools/ })[0])
    fireEvent.click(screen.getAllByRole('button', { name: 'Calculate' })[0]); expect(screen.getByText('3/4')).toBeTruthy()
  })
})
