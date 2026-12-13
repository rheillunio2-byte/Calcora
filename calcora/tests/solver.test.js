import { describe, it, expect } from 'vitest'
import { solveEquation } from '../src/utils/solver.js'
import { solveProblem } from '../src/utils/solve.js'
import { expressionSteps } from '../src/utils/steps.js'
import { evaluate, MathError } from '../src/utils/engine.js'
import { PRACTICE } from '../src/utils/practice.js'

const roots = (eq) => solveEquation(eq).solutions.map((s) => s.exact)
const fails = (eq) => { try { solveEquation(eq) } catch (e) { return e } return null }

describe('linear equations', () => {
  it('solves basic and negative-coefficient equations', () => {
    expect(roots('2x + 4 = 10')).toEqual(['3']); expect(roots('-3x + 7 = -2')).toEqual(['3']); expect(roots('x = 5')).toEqual(['5'])
    expect(roots('5 = x')).toEqual(['5']); expect(roots('3(x - 2) = 2x + 5')).toEqual(['11']); expect(roots('-x = 4')).toEqual(['−4'])
  })
  it('handles fractions and decimals exactly', () => {
    expect(roots('0.1x + 0.2 = 0.5')).toEqual(['3']); expect(roots('x/3 + x/4 = 7')).toEqual(['12']); expect(roots('2x = 1')).toEqual(['1/2'])
    expect(roots('3x = 1')).toEqual(['1/3']); expect(roots('0.5x + 1.25 = 3.75')).toEqual(['5'])
  })
  it('identifies identities and contradictions', () => {
    expect(solveEquation('x + 1 = x + 1').status).toBe('identity'); expect(solveEquation('x + 1 = x + 2').status).toBe('no-solution')
    expect(solveEquation('2(x+1) = 2x + 2').status).toBe('identity'); expect(solveEquation('x^2 + 1 = x^2 + 3').status).toBe('no-solution')
  })
  it('accepts other variable letters', () => { expect(roots('2y + 3 = 7')).toEqual(['2']); expect(solveEquation('2t + 3 = 7').variable).toBe('t') })
})

describe('quadratic equations', () => {
  it('two real roots', () => { expect(roots('x^2 - 5x + 6 = 0')).toEqual(['2', '3']); expect(roots('2x^2 + 3x - 2 = 0')).toEqual(['−2', '1/2']); expect(roots('x^2 = 2x')).toEqual(['0', '2']) })
  it('negative coefficients', () => { expect(roots('-x^2 + 4 = 0')).toEqual(['−2', '2']); expect(roots('-2x^2 - 3x + 2 = 0')).toEqual(['−2', '1/2']) })
  it('fractions and decimals', () => { expect(roots('0.5x^2 - 2 = 0')).toEqual(['−2', '2']); expect(roots('x^2/4 - x + 3/4 = 0').sort()).toEqual(['1', '3']) })
  it('repeated roots', () => {
    const s = solveEquation('x^2 - 6x + 9 = 0'); expect(s.solutions).toHaveLength(1); expect(s.solutions[0].exact).toBe('3'); expect(s.solutions[0].mult).toBe(2); expect(s.resultText).toMatch(/repeated/)
  })
  it('no real solutions', () => { const s = solveEquation('x^2 + 4 = 0'); expect(s.status).toBe('no-real-solution'); expect(s.solutions).toHaveLength(0); expect(s.resultText).toMatch(/No real/) })
  it('irrational roots are exact and verified', () => {
    const s = solveEquation('x^2 - 2 = 0'); expect(s.solutions.map((r) => r.exact)).toEqual(['−√2', '√2']); expect(s.solutions[1].approx).toBe('1.41421356237')
    expect(roots('x^2 - 2x - 1 = 0')).toEqual(['1 − √2', '1 + √2']); expect(roots('x^2 - x - 1 = 0')).toEqual(['(1 − √5) ÷ 2', '(1 + √5) ÷ 2'])
    expect(roots('x^2 - 12 = 0')).toEqual(['−2√3', '2√3'])
    expect(s.verification.every((v) => v.ok)).toBe(true)
  })
  it('does not use the quadratic formula for non-quadratics', () => {
    for (const eq of ['2x + 4 = 10', 'x + 1 = x + 2', 'x^2 + x + 1 = x^2 + 3']) {
      expect(solveEquation(eq).steps.map((s) => s.label + s.math).join(' ')).not.toMatch(/discriminant|quadratic formula|±/i)
    }
  })
})

describe('higher degree and unsupported', () => {
  it('finds rational roots of cubics and quartics', () => {
    expect(roots('x^3 - 6x^2 + 11x - 6 = 0')).toEqual(['1', '2', '3']); expect(roots('x^3 = x')).toEqual(['−1', '0', '1'])
    expect(roots('x^4 - 1 = 0')).toEqual(['−1', '1']); expect(solveEquation('x^4 - 1 = 0').notes.join(' ')).toMatch(/complex/)
  })
  it('refuses unsupported equations clearly instead of guessing', () => {
    for (const eq of ['sin(x) = 0.5', 'x^3 - 2 = 0', '1/x = 2', 'x + y = 3', '2^x = 8', 'x^x = 4', 'sqrt(x) = 3', 'x^2 < 4', 'x = = 2', '3x =', '= 3', '2 = 3', 'pi*x = 2']) {
      const e = fails(eq); expect(e, eq).toBeInstanceOf(MathError); expect(e.message.length).toBeGreaterThan(10)
    }
    expect(fails('x/0 = 1').message).toMatch(/zero/i)
  })
})

describe('step consistency', () => {
  const stepsOf = (eq) => solveEquation(eq).steps
  it('every solved equation ends with a verified check and a final step', () => {
    for (const eq of ['2x+4=10', 'x^2-5x+6=0', 'x^2-2x+1=0', 'x^2-x-1=0', '0.5x^2-2=0', 'x^3-6x^2+11x-6=0']) {
      const s = solveEquation(eq); expect(s.steps.at(-1).final).toBe(true); expect(s.steps.at(-1).label).toMatch(/Check/); expect(s.verification.length).toBe(s.solutions.length)
      expect(s.verification.every((v) => v.ok)).toBe(true)
    }
  })
  it('linear working is arithmetically consistent', () => {
    const s = stepsOf('3x + 5 = 14').map((x) => x.math)
    expect(s).toEqual(['3x + 5 = 14', '3x − 9 = 0', '3x = 9', 'x = 9 ÷ 3', 'x = 3', expect.stringContaining('14 = 14')])
  })
  it('quadratic working reports the right discriminant', () => {
    expect(stepsOf('x^2 - 5x + 6 = 0').find((s) => /discriminant/.test(s.label)).math).toMatch(/= 1$/)
    expect(stepsOf('x^2 + 4 = 0').find((s) => /discriminant/.test(s.label)).math).toMatch(/= −16$/)
    expect(stepsOf('x^2 - 2x + 1 = 0').find((s) => /discriminant/.test(s.label)).math).toMatch(/= 0$/)
  })
  it('expression steps end at exactly the evaluator result', () => {
    for (const e of ['(24 × 5) + 18 ÷ 3', '2+3*4', '2^3^2', '-2^2', '(1+2)*(3+4)', 'sin(30)+cos(60)', '5!/(3!*2!)', '1/3+1/3+1/3', '200+15%', '2pi', 'sqrt(16)+abs(-3)', '7']) {
      const w = expressionSteps(e); const r = evaluate(e)
      expect(w.complete, e).toBe(true)
      const last = w.steps.at(-1); expect(last.final).toBe(true); expect(last.math.replace('−', '-')).toBe(r.text)
    }
  })
  it('expression steps follow the order of operations', () => {
    const w = expressionSteps('2 + 3 * 4').steps.map((s) => s.math); expect(w).toEqual(['2 + 3 × 4', '2 + 12', '14'])
    expect(expressionSteps('(1+2)*3^2').steps.map((s) => s.math)).toEqual(['(1 + 2) × 3^2', '3 × 3^2', '3 × 9', '27'])
  })
  it('solveProblem labels completeness honestly', () => {
    expect(solveProblem('2x + 4 = 10').completeness).toBe('full'); expect(solveProblem('1+1').completeness).toBe('full')
    expect(solveProblem('x^3 - 6x^2 + 11x - 6 = 0').completeness).toBe('full')
    expect(() => solveProblem('x^5 + x^3 + x + 1 = 0')).toThrow(/not supported/)
    expect(solveProblem('(100 + 100) + 10%').completeness).toBe('answer-only')
  })
})

describe('practice problems are verified by the real solver', () => {
  for (const p of PRACTICE) {
    it(`${p.id}: ${p.problem}`, () => {
      const r = solveProblem(p.problem)
      const norm = (t) => t.replace(/≈ /g, '').replace(/ \(= [\d.]+\)/g, '').replace(/\s+/g, ' ').replace(/,\s*/g, ', ')
      if (p.id === 'q3') expect(r.resultText).toBe('x = 3 (repeated root)')
      else if (p.id === 'q4') expect(r.status).toBe('no-real-solution')
      else if (p.id === 'q5') expect(r.solutions.map((s) => s.exact)).toEqual(['1 − √2', '1 + √2'])
      else expect(norm(r.resultText)).toBe(p.answer)
      expect(r.completeness).toBe('full')
    })
  }
})
