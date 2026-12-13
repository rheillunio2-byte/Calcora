# 🧮 Calcora — Calculator, Equation Solver and Math Workspace

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-80%20automated-green)
![License](https://img.shields.io/badge/License-MIT-green)

Calcora is a browser-based mathematical workspace for students: a scientific calculator, a step-by-step solver for expressions and polynomial equations, a function grapher, small exact helper tools, and image-based problem capture with a mandatory review step. Everything runs in the browser. There is no backend, no paid API and no AI service.

> **Screenshots:** the images in `images/` show the previous (v1) interface and have **not** been regenerated for v2.

## Repository layout and application root

The Vite application is in the **`calcora/`** folder, not the repository root.

```
Calcora/
├─ calcora/                 ← application root (run all npm commands here)
│  ├─ src/
│  │  ├─ App.jsx            app shell, navigation, theme, history wiring
│  │  ├─ components/        Calculator, Solver, HistoryDrawer, CopyButton
│  │  ├─ features/
│  │  │  ├─ ocr/            OcrPanel, useOcr (worker lifecycle), image tools, text cleanup
│  │  │  ├─ graph/          GraphPanel (canvas)
│  │  │  └─ tools/          fractions, ratios, percentages, statistics, polynomials
│  │  ├─ hooks/             usePersistentState, useHistory
│  │  └─ utils/             engine.js (parser/evaluator), solver.js, steps.js, solve.js,
│  │                        rational.js, history.js, graph.js, tools.js, practice.js
│  ├─ tests/                Vitest suites
│  └─ package.json
├─ images/  README.md  CONTRIBUTING.md  LICENSE
```

## Setup

Requires Node.js 18 or newer.

```bash
git clone https://github.com/rheillunio2-byte/Calcora.git
cd Calcora/calcora
npm install
npm run dev        # development server
npm test           # automated tests
npm run build      # production build into calcora/dist
```

## Deploying (Vercel or any static host)

- **Vercel:** import the repository and set **Root Directory = `calcora`**. Framework preset *Vite*, build command `npm run build`, output directory `dist` (also set in `calcora/vercel.json`).
- **Other static hosts** (Netlify, GitHub Pages, …): build inside `calcora/` and publish `calcora/dist`. No server code is required.

## What is implemented

**Calculator**
- 40-digit decimal arithmetic, so `0.1 + 0.2` is exactly `0.3` and large integers stay exact (`9007199254740993 + 1`).
- Correct precedence, brackets, implicit multiplication (`2(3+4)`, `2π`), unary minus (`-2^2 = -4`), `^` (right-associative), `n!` (0–1000), `√`, `cbrt`, `root(x, n)`, `abs`, `ln`, `log`, `log(x, base)`, `exp`, `floor`, `ceil`, `round`, trig and inverse trig in **DEG or RAD**. Trig is exact at multiples of 90° (`sin(180) = 0`).
- Percent works like a handheld calculator: `100 + 10% = 110`, `200 × 10% = 20`, `50% = 0.5`.
- Division by zero, `sqrt(-4)`, `ln(0)`, `tan(90°)`, `0^0`, invalid syntax, over-long or deeply nested input produce a readable error, never `NaN`/`Infinity`.
- Results that cannot be shown exactly display `≈` with a "rounded to 14 significant digits" note; hover shows more digits.
- Editable expression field, caret-aware keypad, `ans` (previous answer), keyboard support (Enter, Backspace, Esc, typing), copy result.

**Smart solver**
- Arithmetic expressions with steps generated one operation at a time from the same evaluator that produces the answer (and re-checked against it).
- Equations in one variable with exact rational arithmetic: linear, quadratic (two roots, repeated root, no real roots, exact irrational roots such as `1 ± √2`), identities and contradictions, negative/decimal/fractional coefficients, bracketed forms.
- Cubic and higher polynomials **only when they have rational roots** (Rational Root Theorem); otherwise Calcora says so.
- Every root is substituted back into the original equation (exact for rational roots, 40-digit decimal otherwise).
- Each result is labelled **Complete worked solution** or **Final answer only**.
- 15 practice problems (arithmetic, linear, quadratic); each is verified by the automated tests.

**OCR (Tesseract.js)** — upload → rotate/trim → read → **edit and review** → confirm → *then* press Solve. Nothing is solved automatically. Files are validated (PNG/JPG/WEBP/BMP, ≤ 8 MB), images are downscaled before recognition, the worker is terminated after every run/cancel/unmount, and preview URLs are revoked.

**Graph** — up to 4 functions of `x`, pan (drag/arrow keys), zoom (wheel/buttons/+ −), reset, hover trace, table of values, undefined points and asymptotes break the curve.

**Tools** — fraction simplifier, ratio simplifier, percentage helpers, statistics (mean, median, mode, range, population/sample variance and SD), polynomial evaluation and rational factoring.

**History** — saved in `localStorage` (up to 200 entries), survives refresh, search/filter, reuse, copy, delete one, clear all (with confirmation); corrupted or outdated data is discarded safely.

**Motion** — animated tab transitions, staggered step-by-step reveal, result pop, keypad press ripple, sliding history drawer, left-to-right graph sweep, ambient background glow. All animation is disabled automatically when the system asks for reduced motion.

**Interface & accessibility** — dark/light theme (persisted), mobile bottom navigation (the old layout had none below 540 px), skip link, labelled controls, visible focus, ARIA live regions, reduced-motion and larger minimum text sizes. `Alt+1…4` switch tabs.

## Limitations (please read)

- The equation solver handles **one variable and polynomial equations only**. It does not solve trigonometric, exponential, logarithmic, radical or rational (variable in a denominator) equations, systems of equations or inequalities, and it does not solve cubics/quartics with irrational roots. These produce a clear "not supported" message.
- `(-8)^(1/3)` is rejected (use `cbrt(-8)` or `root(-8, 3)`); complex numbers are not supported in the calculator.
- Percent after a bracketed longer expression has no step-by-step form (final answer only).
- OCR is unreliable for handwriting, low-quality photos and small exponents/fractions — always review. The Tesseract engine and English language data are downloaded from a CDN on first use, so the first scan needs an internet connection.
- The grapher uses double-precision numbers for speed (the calculator does not).
- Matrices, unit conversion and symbolic algebra are not implemented.

## Testing status — what was and was not verified

- ✅ **Automated (Vitest + jsdom): 80 tests** covering arithmetic, precedence, parentheses, negatives, decimals, percentages, powers/roots, factorials, DEG/RAD trig, division by zero, invalid and unsafe input, linear/quadratic/repeated-root/no-real-root/unsupported equations, step consistency, practice problems, history persistence and corruption handling, OCR review workflow with a mocked Tesseract worker, keyboard interactions, theme persistence, graph/table helpers and tools.
- ✅ `npm run build` succeeds.
- ⚠️ **Not performed:** visual review of the animations and layout in a real browser (none was available when v2.1 was built); testing in real browsers or on real phones, real Tesseract recognition quality, canvas graph rendering and pointer/touch gestures, image rotate/crop (canvas), and visual/contrast review. jsdom tests are not a substitute for these.

## Technologies

React 18 · Vite · decimal.js (exact decimal arithmetic) · Tesseract.js (OCR, lazy-loaded) · Lucide React · custom CSS · Vitest + Testing Library. A custom restricted parser replaces Math.js/Nerdamer; no `eval` is used.

## Contributing & license

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the MIT License ([LICENSE](LICENSE)).

Built by **Rheil Evans T. Lunio (RETL)** — [@rheillunio2-byte](https://github.com/rheillunio2-byte)
