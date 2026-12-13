import { describe, it, expect } from 'vitest'
import { evaluate, MathError } from '../src/utils/engine.js'

const val = (e, o) => evaluate(e, o).text
const err = (e, o) => { try { evaluate(e, o) } catch (x) { return x } return null }

describe('arithmetic', () => {
  it('basic operations', () => {
    expect(val('2+3')).toBe('5'); expect(val('10-4')).toBe('6'); expect(val('6×7')).toBe('42'); expect(val('9÷3')).toBe('3')
  })
  it('operator precedence', () => {
    expect(val('2+3*4')).toBe('14'); expect(val('2*3+4*5')).toBe('26'); expect(val('10-2-3')).toBe('5'); expect(val('100/10/5')).toBe('2')
    expect(val('2^3^2')).toBe('512'); expect(val('-2^2')).toBe('-4'); expect(val('(-2)^2')).toBe('4'); expect(val('2^-2')).toBe('0.25')
  })
  it('parentheses and nesting', () => {
    expect(val('(2+3)*4')).toBe('20'); expect(val('((1+2)*(3+4))-5')).toBe('16'); expect(val('2(3+4)')).toBe('14'); expect(val('(2)(3)')).toBe('6')
  })
  it('negative numbers', () => {
    expect(val('-5+3')).toBe('-2'); expect(val('3--2')).toBe('5'); expect(val('-(3+4)')).toBe('-7'); expect(val('2*-3')).toBe('-6')
  })
  it('decimal arithmetic is exact', () => {
    expect(val('0.1+0.2')).toBe('0.3'); expect(evaluate('0.1+0.2').rounded).toBe(false)
    expect(val('1.1*1.1')).toBe('1.21'); expect(val('.5+.25')).toBe('0.75'); expect(val('0.3-0.1')).toBe('0.2')
  })
  it('percentages behave like a handheld calculator', () => {
    expect(val('50%')).toBe('0.5'); expect(val('100+10%')).toBe('110'); expect(val('200-10%')).toBe('180')
    expect(val('200*10%')).toBe('20'); expect(val('50+50%')).toBe('75'); expect(val('200+10%+10%')).toBe('242')
  })
  it('powers, roots and constants', () => {
    expect(val('2^10')).toBe('1024'); expect(val('sqrt(144)')).toBe('12'); expect(val('cbrt(-27)')).toBe('-3'); expect(val('root(-32,5)')).toBe('-2')
    expect(val('root(81,4)')).toBe('3'); expect(val('√(49)')).toBe('7'); expect(val('√16')).toBe('4'); expect(val('4²')).toBe('16')
    expect(val('pi', {})).toBe('3.1415926535898'); expect(evaluate('2pi').text).toBe('6.2831853071796'); expect(val('e^1')).toBe('2.718281828459')
    expect(val('log(1000)')).toBe('3'); expect(val('ln(e)')).toBe('1'); expect(val('log(8,2)')).toBe('3'); expect(val('abs(-4.5)')).toBe('4.5')
  })
  it('factorials', () => {
    expect(val('0!')).toBe('1'); expect(val('5!')).toBe('120'); expect(val('20!')).toBe('2432902008176640000'); expect(val('3!!')).toBe('720')
    expect(val('2^3!')).toBe('64')
    expect(err('(-3)!')).toBeInstanceOf(MathError); expect(err('2.5!')).toBeInstanceOf(MathError); expect(err('1001!')).toBeInstanceOf(MathError)
  })
  it('keeps large integers exact and flags rounding honestly', () => {
    expect(val('9007199254740993+1')).toBe('9007199254740994')
    expect(evaluate('1/3').rounded).toBe(true); expect(evaluate('1/3').text).toBe('0.33333333333333')
    expect(evaluate('1/3').full.length).toBeGreaterThan(20)
    expect(evaluate('sqrt(2)').rounded).toBe(true); expect(evaluate('sqrt(4)').rounded).toBe(false)
    expect(val('10^30')).toBe('1e30'); expect(val('123456789.123456789')).toBe('123456789.12346'); expect(evaluate('123456789.123456789').rounded).toBe(true)
  })
  it('uses the previous answer', () => {
    expect(val('ans*2', { ans: '21' })).toBe('42'); expect(err('ans+1')).toBeInstanceOf(MathError)
  })
})

describe('trigonometry', () => {
  it('degrees give exact values at special angles', () => {
    const d = { angleMode: 'DEG' }
    expect(val('sin(0)', d)).toBe('0'); expect(val('sin(30)', d)).toBe('0.5'); expect(val('sin(90)', d)).toBe('1'); expect(val('sin(180)', d)).toBe('0')
    expect(val('cos(60)', d)).toBe('0.5'); expect(val('cos(90)', d)).toBe('0'); expect(val('cos(180)', d)).toBe('-1'); expect(val('tan(45)', d)).toBe('1')
    expect(val('sin(-30)', d)).toBe('-0.5'); expect(val('sin(390)', d)).toBe('0.5'); expect(val('sin(360)', d)).toBe('0')
    expect(val('asin(0.5)', d)).toBe('30'); expect(val('acos(0)', d)).toBe('90'); expect(val('atan(1)', d)).toBe('45')
  })
  it('radians', () => {
    const r = { angleMode: 'RAD' }
    expect(val('sin(pi)', r)).toBe('0'); expect(val('cos(pi)', r)).toBe('-1'); expect(val('cos(pi/2)', r)).toBe('0')
    expect(Number(val('tan(1.5707963267948966)', r))).toBeGreaterThan(1.6e16)
    expect(Number(val('sin(1)', r))).toBeCloseTo(0.8414709848079, 12); expect(val('atan(1)*4', r)).toBe('3.1415926535898')
  })
  it('modes really differ', () => {
    expect(val('sin(1)', { angleMode: 'DEG' })).not.toBe(val('sin(1)', { angleMode: 'RAD' }))
    expect(Number(val('sin(1)', { angleMode: 'DEG' }))).toBeCloseTo(0.01745240643728, 12)
  })
  it('undefined values are errors, not silent numbers', () => {
    expect(err('tan(90)', { angleMode: 'DEG' })).toBeInstanceOf(MathError); expect(err('tan(270)', { angleMode: 'DEG' })).toBeInstanceOf(MathError)
    expect(err('tan(pi/2)', { angleMode: 'RAD' })).toBeInstanceOf(MathError)
    expect(err('asin(2)')).toBeInstanceOf(MathError); expect(err('acos(-1.5)')).toBeInstanceOf(MathError)
  })
})

describe('errors and validation', () => {
  it('division by zero', () => {
    for (const e of ['1/0', '5/(3-3)', '0/0', '0^-1']) expect(err(e).message).toMatch(/divide by zero/i)
    expect(err('0^0').message).toMatch(/undefined/)
  })
  it('domain errors', () => {
    expect(err('sqrt(-4)').message).toMatch(/not real/); expect(err('ln(0)')).toBeInstanceOf(MathError); expect(err('log(-1)')).toBeInstanceOf(MathError)
    expect(err('(-8)^(1/3)')).toBeInstanceOf(MathError); expect(err('root(-4,2)')).toBeInstanceOf(MathError)
  })
  it('invalid expressions give understandable messages', () => {
    expect(err('')).toBeInstanceOf(MathError); expect(err('   ').message).toMatch(/Enter/)
    expect(err('(1+2').message).toMatch(/closing parenthesis/); expect(err('1+2)').message).toMatch(/Unmatched/)
    expect(err('1+').message).toMatch(/incomplete/); expect(err('*3').message).toMatch(/Unexpected/); expect(err('2 3').message).toMatch(/Missing operator/)
    expect(err('sin').message).toMatch(/needs parentheses/); expect(err('sin()').message).toMatch(/argument/); expect(err('x+1').message).toMatch(/variable/)
    expect(err('1+2=3').message).toMatch(/equation/); expect(err('2 $ 3').message).toMatch(/Unexpected character/)
  })
  it('only supported syntax is accepted (no unsafe evaluation)', () => {
    for (const e of ['import("x")', 'constructor', 'process.exit()', 'a=5', '[1,2]', '{a:1}', '"a"+"b"', '5 mod 3', 'eval("1")', 'window', '1;2', 'alert(1)', 'toString()', '__proto__'])
      expect(err(e), e).toBeInstanceOf(MathError)
  })
  it('limits very long, deep and exploding expressions', () => {
    expect(err('1+'.repeat(200) + '1').message).toMatch(/too long|too complex/)
    expect(err('('.repeat(60) + '1' + ')'.repeat(60)).message).toMatch(/nested|too long/)
    expect(err('9^9^9^9').message).toMatch(/too large/i)
    expect(err('1e99999999999999999')).toBeInstanceOf(MathError)
    const t = Date.now(); err('9^9^9^9^9'); expect(Date.now() - t).toBeLessThan(2000)
  })
})
