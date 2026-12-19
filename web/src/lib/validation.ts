// The same password rule the API enforces, so people see the problem before
// the request is sent.
export function passwordProblem(value: string): string {
  if (value.length < 8) return 'Use at least 8 characters.'
  if (!/[a-zA-Z]/.test(value)) return 'Include at least one letter.'
  if (!/[0-9]/.test(value)) return 'Include at least one number.'
  return ''
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
