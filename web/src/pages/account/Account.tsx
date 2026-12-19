import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { api } from '../../lib/api'
import { useAuth, useUser } from '../../lib/auth-context'
import { messageOf } from '../../lib/errors'
import type { User } from '../../lib/types'
import { fileProblem, FILE_RULES, uploadFile } from '../../lib/upload'
import { passwordProblem } from '../../lib/validation'
import styles from './Account.module.css'

function AvatarSection() {
  const user = useUser()
  const { setUser } = useAuth()
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')

  const change = useMutation({
    mutationFn: async (file: File) => {
      const fileKey = await uploadFile('avatar', file)
      await api.post('/v1/users/me/avatar', { fileKey })
      // Reload the user so the avatar has the same form as after sign-in.
      return api.get<User>('/v1/users/me')
    },
    onSuccess: (updated) => {
      setUser(updated)
      void queryClient.invalidateQueries({ queryKey: ['avatar'] })
      toast.success('Avatar updated.')
    },
    onError: (error) => setProblem(messageOf(error, 'Could not update the avatar.')),
  })

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    setProblem('')
    const message = fileProblem('avatar', file)
    if (message) return setProblem(message)
    change.mutate(file!)
  }

  return (
    <Card className={styles.section}>
      <h2>Avatar</h2>
      <div className={styles.avatarRow}>
        <Avatar user={user} size={88} />
        <div>
          <input ref={input} type="file" hidden accept={FILE_RULES.avatar.types.join(',')} aria-label="Avatar file" onChange={handleChange} />
          <Button variant="secondary" loading={change.isPending} onClick={() => input.current?.click()}>
            Change avatar
          </Button>
          <p className={styles.hint}>{FILE_RULES.avatar.hint}</p>
          {problem && (
            <p role="alert" className={styles.error}>
              {problem}
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}

function PasswordSection() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')

  const change = useMutation({
    mutationFn: () => api.patch('/v1/users/me/password', { currentPassword: current, newPassword: next }),
    onSuccess: () => {
      setCurrent('')
      setNext('')
      setConfirm('')
      toast.success('Password changed.')
    },
    onError: (caught) => setError(messageOf(caught, 'Could not change the password.')),
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!current) return setError('Enter your current password.')
    const problem = passwordProblem(next)
    if (problem) return setError(problem)
    if (next !== confirm) return setError('The new passwords do not match.')
    if (next === current) return setError('The new password must differ from the current one.')
    change.mutate()
  }

  return (
    <Card className={styles.section}>
      <h2>Change password</h2>
      <form onSubmit={handleSubmit} noValidate className={styles.form}>
        <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with letters and numbers. It must differ from your recent passwords."
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div>
          <Button type="submit" loading={change.isPending}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  )
}

export function Account() {
  return (
    <>
      <PageHeader title="Account" description="Your avatar and password." />
      <AvatarSection />
      <PasswordSection />
    </>
  )
}
