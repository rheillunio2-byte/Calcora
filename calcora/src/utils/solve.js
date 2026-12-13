// Single entry point used by the Smart Solver UI.
import { evaluate, MathError } from './engine.js'
import { expressionSteps } from './steps.js'
import { solveEquation } from './solver.js'

// completeness: 'full' = complete worked solution, 'answer-only' = verified final answer only
export function solveProblem(input, { angleMode = 'DEG', ans = null } = {}) {
  const text = String(input || '').trim()
  if (!text) throw new MathError('Type an expression or equation first.')
  if (text.includes('\n')) throw new MathError('Enter one problem at a time (one line).')
  if (text.includes('=')) return solveEquation(text)
  const result = evaluate(text, { angleMode, ans })
  const work = expressionSteps(text, { angleMode, ans })
  return {
    kind: 'expression',
    input: text,
    status: 'solved',
    resultText: `${result.rounded ? '≈ ' : ''}${result.text}`,
    result,
    steps: work.steps,
    completeness: work.complete ? 'full' : 'answer-only',
    notes: work.complete ? [] : [work.note],
    verification: []
  }
}

export function solutionToText(sol) {
  if (!sol) return ''
  const lines = [`Problem: ${sol.input}`, `Answer: ${sol.resultText}`]
  if (sol.completeness !== 'full') lines.push('(Final answer only; a complete walkthrough is not available for this problem.)')
  sol.steps?.forEach((s, i) => lines.push(`${i + 1}. ${s.label}\n   ${String(s.math).split('\n').join('\n   ')}`))
  sol.notes?.forEach((n) => lines.push(`Note: ${n}`))
  return lines.join('\n')
}
