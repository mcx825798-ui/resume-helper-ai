import { formatBytes, pluralize } from './format'

describe('formatBytes', () => {
  it('chooses a sensible unit', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
  })
})

describe('pluralize', () => {
  it('uses the singular only for exactly one', () => {
    expect(pluralize(1, 'job')).toBe('1 job')
    expect(pluralize(0, 'job')).toBe('0 jobs')
    expect(pluralize(2, 'analysis', 'analyses')).toBe('2 analyses')
  })
})
