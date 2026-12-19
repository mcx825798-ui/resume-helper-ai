import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import toast from 'react-hot-toast'
import { AuthLayout } from '../app/AuthLayout'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/Field'
import { api, ApiError } from '../lib/api'
import { isEmail, passwordProblem } from '../lib/validation'

// Three steps: ask for a code, enter the code, choose a new password.
type Step = 'email' | 'code' | 'password'

const COPY: Record<Step, { title: string; subtitle: string; button: string }> = {
  email: { title: 'Reset your password', subtitle: 'Enter your email and we will send you a 6-digit code.', button: 'Send code' },
  code: { title: 'Check your email', subtitle: 'Enter the 6-digit code we sent you.', button: 'Verify code' },
  password: { title: 'Choose a new password', subtitle: 'It must differ from your recent passwords.', button: 'Reset password' },
}

export function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (step === 'email' && !isEmail(email)) return setError('Enter a valid email address.')
    if (step === 'code' && !/^\d{6}$/.test(code.trim())) return setError('The code is 6 digits.')
    if (step === 'password') {
      const problem = passwordProblem(password)
      if (problem) return setError(problem)
      if (password !== confirm) return setError('The passwords do not match.')
    }

    setSubmitting(true)
    try {
      if (step === 'email') {
        await api.post('/v1/auth/forgot-password', { email: email.trim() })
        setStep('code')
      } else if (step === 'code') {
        const result = await api.post<{ resetToken: string }>('/v1/auth/verify-code', { email: email.trim(), code: code.trim() })
        setResetToken(result.resetToken)
        setStep('password')
      } else {
        await api.post('/v1/auth/reset-password', { email: email.trim(), resetToken, newPassword: password })
        toast.success('Password changed. Sign in with your new password.')
        navigate('/login')
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const copy = COPY[step]

  return (
    <AuthLayout
      title={copy.title}
      subtitle={copy.subtitle}
      footer={
        <>
          Remembered it? <Link to="/login">Back to sign in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {step === 'email' && (
          <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
        {step === 'code' && (
          <TextField
            label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            hint="If an account exists for that email, a code is on its way."
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        )}
        {step === 'password' && (
          <>
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              hint="At least 8 characters, with letters and numbers."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </>
        )}
        {error && (
          <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.9375rem' }}>
            {error}
          </p>
        )}
        <Button type="submit" loading={submitting}>
          {copy.button}
        </Button>
      </form>
    </AuthLayout>
  )
}
