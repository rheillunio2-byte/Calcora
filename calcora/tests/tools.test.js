import { describe, it, expect } from 'vitest'
import { simplifyFraction, simplifyRatio, percentOf, whatPercent, percentChange, statistics, factorPolynomial, evaluatePolynomial } from '../src/utils/tools.js'
import { compileAll, sampleSegments, tableOfValues, zoomView } from '../src/utils/graph.js'

describe('tools', () => {
  it('fractions', () => {
    expect(simplifyFraction('18/24').fraction).toBe('3/4'); expect(simplifyFraction('0.75').fraction).toBe('3/4'); expect(simplifyFraction('7/3').mixed).toBe('2 1/3')
    expect(simplifyFraction('-6/8').fraction).toBe('−3/4'); expect(simplifyFraction('18/24').gcd).toBe('6'); expect(() => simplifyFraction('1/0')).toThrow(/zero/)
    expect(() => simplifyFraction('abc')).toThrow()
  })
  it('ratios and percentages', () => {
    expect(simplifyRatio('12', '18').ratio).toBe('2 : 3'); expect(simplifyRatio('0.5', '1.5').ratio).toBe('1 : 3')
    expect(percentOf('15', '240')).toBe('36'); expect(whatPercent('30', '120')).toBe('25%'); expect(percentChange('80', '100').change).toBe('+25%')
    expect(percentChange('100', '80').direction).toBe('decrease'); expect(() => percentChange('0', '5')).toThrow()
  })
  it('statistics', () => {
    const s = statistics('2, 4, 4, 4, 5, 5, 7, 9'); expect(s.mean).toBe('5'); expect(s.median).toBe('4.5'); expect(s.mode).toBe('4'); expect(s.populationSD).toBe('2'); expect(s.range).toBe('7')
    expect(() => statistics('')).toThrow(); expect(() => statistics('1, x')).toThrow()
  })
  it('polynomials', () => {
    expect(factorPolynomial('1, -5, 6').text).toBe('(x − 2)(x − 3)'); expect(factorPolynomial('2, 3, -2').text).toMatch(/\(2x − 1\)\(x \+ 2\)|\(x \+ 2\)\(2x − 1\)/)
    expect(factorPolynomial('1, 0, 1').text).toBe('(x² + 1)'); expect(factorPolynomial('1, -2, 1').text).toBe('(x − 1)²')
    expect(evaluatePolynomial('1, -5, 6', '2')).toBe('0'); expect(evaluatePolynomial('2, 0, -1', '0.5')).toBe('−1/2 (= −0.5)')
    expect(() => evaluatePolynomial('0, 1', '1')).toThrow()
  })
})

describe('graph helpers', () => {
  it('compiles valid functions and reports invalid ones', () => {
    const [a, b, c] = compileAll(['x^2', 'x +', ''])
    expect(a.f(3)).toBe(9); expect(b.error).toMatch(/incomplete/); expect(c.f).toBeNull()
    expect(compileAll(['sin(x)'], 'DEG')[0].f(30)).toBeCloseTo(0.5, 12); expect(compileAll(['sin(x)'], 'RAD')[0].f(Math.PI / 2)).toBeCloseTo(1, 12)
    expect(compileAll(['y+1'])[0].error).toMatch(/variable/)
  })
  it('splits curves at discontinuities and undefined points', () => {
    const f = compileAll(['1/x'])[0].f
    const segs = sampleSegments(f, -5, 5, -5, 5, 500); expect(segs.length).toBeGreaterThanOrEqual(2)
    expect(sampleSegments(compileAll(['sqrt(x)'])[0].f, -4, 4, -5, 5, 200).every((s) => s.every(([x]) => x >= 0))).toBe(true)
  })
  it('table of values and zoom', () => {
    const f = compileAll(['2x+1'])[0].f; expect(tableOfValues(f, 0, 1, 3)).toEqual([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }])
    expect(tableOfValues(compileAll(['1/x'])[0].f, -1, 1, 3)[1].y).toBeNull(); expect(() => tableOfValues(f, 0, 0, 3)).toThrow(); expect(() => tableOfValues(f, 0, 1, 999)).toThrow()
    const z = zoomView({ xmin: -10, xmax: 10, ymin: -5, ymax: 5 }, 0.5, 0, 0); expect(z.xmax - z.xmin).toBe(10)
  })
})
