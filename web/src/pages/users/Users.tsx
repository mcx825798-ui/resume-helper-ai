import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { TextField } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { SearchInput } from '../../components/ui/SearchInput'
import { Avatar } from '../../components/ui/Avatar'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import type { User } from '../../lib/types'
import { usePagedList } from '../../lib/usePagedList'
import { isEmail, passwordProblem } from '../../lib/validation'

function CreateUserModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState({ fullName: '', email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const create = useMutation({
    mutationFn: () => api.post<{ user: User }>('/v1/users', { ...values, fullName: values.fullName.trim(), email: values.email.trim() }),
    onSuccess: ({ user }) => {
      toast.success(`${user.fullName} was added.`)
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      onClose()
    },
    onError: (error) => setErrors({ form: messageOf(error, 'Could not add the user.') }),
  })

  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!values.fullName.trim()) next.fullName = 'Enter the full name.'
    if (!isEmail(values.email)) next.email = 'Enter a valid email address.'
    const problem = passwordProblem(values.password)
    if (problem) next.password = problem
    setErrors(next)
    if (Object.keys(next).length === 0) create.mutate()
  }

  return (
    <Modal
      open
      title="Add a user"
      description="Creates a normal account with an initial password."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" loading={create.isPending}>
            Add user
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <TextField label="Full name" value={values.fullName} onChange={set('fullName')} error={errors.fullName} />
        <TextField label="Email" type="email" value={values.email} onChange={set('email')} error={errors.email} />
        <TextField label="Initial password" type="password" autoComplete="new-password" value={values.password} onChange={set('password')} error={errors.password} hint="At least 8 characters, with letters and numbers." />
        {errors.form && (
          <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.9375rem' }}>
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}

function ViewUserModal({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useQuery({ queryKey: ['users', 'detail', id], queryFn: () => api.get<User>(`/v1/users/${id}`) })
  const user = query.data

  const rows: [string, string | undefined][] = user
    ? [
        ['Full name', user.fullName],
        ['Display name', user.displayName],
        ['Email', user.email],
        ['Account type', user.accountType],
        ['Role', user.role],
        ['Field', user.field],
        ['Goal', user.goal],
        ['Joined', formatDate(user.createdAt)],
      ]
    : []

  return (
    <Modal open title="User" description={user?.email} onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {query.isLoading && <p>Loading…</p>}
      {query.isError && <p role="alert">{messageOf(query.error, 'Could not load this user.')}</p>}
      {user && (
        <dl style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '10px 16px', margin: 0 }}>
          {rows.map(([label, value]) => (
            <div key={label} style={{ display: 'contents' }}>
              <dt style={{ color: 'var(--muted)', fontWeight: 600 }}>{label}</dt>
              <dd style={{ margin: 0, wordBreak: 'break-word' }}>{value || '—'}</dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  )
}

export function Users() {
  const list = usePagedList<User>({ key: 'users', path: '/v1/users', listKey: 'users' })
  const [creating, setCreating] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)

  const columns: Column<User>[] = [
    {
      header: 'Name',
      cell: (user) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar user={user} size={32} />
          <div>
            <strong>{user.fullName}</strong>
            <div style={{ color: 'var(--ink-soft)', fontSize: '0.875rem' }}>{user.email}</div>
          </div>
        </div>
      ),
    },
    { header: 'Role', cell: (user) => <Badge tone={user.accountType === 'admin' ? 'brand' : 'neutral'}>{user.accountType}</Badge> },
    { header: 'Joined', cell: (user) => formatDate(user.createdAt) },
    {
      header: 'Actions',
      align: 'right',
      cell: (user) => (
        <Button size="sm" variant="ghost" onClick={() => setViewing(user._id)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Users"
        description="Everyone with an account. Only admins can see this page."
        actions={<Button onClick={() => setCreating(true)}>Add user</Button>}
      />
      <Card style={{ padding: 0 }}>
        <div style={{ display: 'flex', padding: 16 }}>
          <SearchInput label="Search users" placeholder="Search by name or email" onSearch={list.setKeyword} />
        </div>
        <DataTable
          caption="Users"
          rows={list.items}
          columns={columns}
          rowKey={(user) => user._id}
          loading={list.isLoading}
          empty={<EmptyState title="No users found">Try a different search.</EmptyState>}
        />
        <Pagination
          page={list.page}
          pageSize={list.pageSize}
          totalItems={list.totalItems}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          noun={['user', 'users']}
        />
      </Card>

      {creating && <CreateUserModal onClose={() => setCreating(false)} />}
      {viewing && <ViewUserModal id={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}
