import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import toast from 'react-hot-toast'
import { AuthLayout } from '../app/AuthLayout'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/Field'
import { api, ApiError } from '../lib/api'
import { isEmail, passwordProblem } from '../lib/validation'

export function Register() {
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!fullName.trim()) next.fullName = 'Enter your name.'
    if (!isEmail(email)) next.email = 'Enter a valid email address.'
    const problem = passwordProblem(password)
    if (problem) next.password = problem
    if (!problem && confirm !== password) next.confirm = 'The passwords do not match.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      await api.post('/v1/auth/register', { fullName: fullName.trim(), email: email.trim(), password })
      toast.success('Account created. Sign in to get started.')
      navigate('/login')
    } catch (error) {
      setErrors({ form: error instanceof ApiError ? error.message : 'Could not create the account.' })
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Track jobs and see how your résumé fits each one."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <TextField label="Full name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={errors.fullName} />
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with letters and numbers."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        {errors.form && (
          <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.9375rem' }}>
            {errors.form}
          </p>
        )}
        <Button type="submit" loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
