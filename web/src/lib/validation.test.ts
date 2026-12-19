import { isEmail, passwordProblem } from './validation'

describe('passwordProblem', () => {
  it.each([
    ['short1', /at least 8/],
    ['12345678', /letter/],
    ['abcdefgh', /number/],
  ])('explains what is wrong with %s', (value, message) => {
    expect(passwordProblem(value)).toMatch(message)
  })

  it('accepts a password that meets the rule', () => {
    expect(passwordProblem('longenough1')).toBe('')
  })
})

describe('isEmail', () => {
  it('accepts normal addresses and rejects broken ones', () => {
    expect(isEmail('pat@example.com')).toBe(true)
    expect(isEmail('  pat@example.com ')).toBe(true)
    expect(isEmail('pat@example')).toBe(false)
    expect(isEmail('pat example.com')).toBe(false)
    expect(isEmail('')).toBe(false)
  })
})
