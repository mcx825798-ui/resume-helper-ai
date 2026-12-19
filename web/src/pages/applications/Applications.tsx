import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { StatusBadge } from '../../components/StatusBadge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { SelectField } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { SearchInput } from '../../components/ui/SearchInput'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import { STATUS_LABEL } from '../../lib/labels'
import { APPLICATION_STATUSES, type Application } from '../../lib/types'
import { usePagedList } from '../../lib/usePagedList'
import { ApplicationFormModal } from './ApplicationFormModal'

export function Applications() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const list = usePagedList<Application>({
    key: 'applications',
    path: '/v1/applications',
    listKey: 'applications',
    filters: { status: status || undefined },
  })

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Application | null>(null)
  const [deleting, setDeleting] = useState<Application | null>(null)

  const remove = useMutation({
    mutationFn: (application: Application) => api.delete(`/v1/applications/${application._id}`),
    onSuccess: () => {
      toast.success('Application deleted.')
      setDeleting(null)
      if (list.items.length === 1 && list.page > 1) list.setPage(list.page - 1)
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (error) => {
      toast.error(messageOf(error, 'Could not delete the application.'))
      setDeleting(null)
    },
  })

  const columns: Column<Application>[] = [
    {
      header: 'Position',
      cell: (application) => (
        <div>
          <strong>{application.position}</strong>
          <div style={{ color: 'var(--ink-soft)', fontSize: '0.875rem' }}>{application.company}</div>
        </div>
      ),
    },
    { header: 'Status', cell: (application) => <StatusBadge status={application.status} /> },
    { header: 'Applied', cell: (application) => formatDate(application.appliedAt) },
    {
      header: 'Notes',
      cell: (application) => (
        <span title={application.notes} style={{ display: 'inline-block', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--ink-soft)' }}>
          {application.notes || '—'}
        </span>
      ),
    },
    {
      header: 'Actions',
      align: 'right',
      cell: (application) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(application)
              setFormOpen(true)
            }}
          >
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(application)} style={{ color: 'var(--danger)' }}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Applications"
        description="Where you have applied, and how each one is going."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Add application
          </Button>
        }
      />

      <Card style={{ padding: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16, padding: 16 }}>
          <SearchInput label="Search applications" placeholder="Search by company or position" onSearch={list.setKeyword} />
          <div style={{ minWidth: 180 }}>
            <SelectField label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {APPLICATION_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {STATUS_LABEL[value]}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
        <DataTable
          caption="Your applications"
          rows={list.items}
          columns={columns}
          rowKey={(application) => application._id}
          loading={list.isLoading}
          empty={<EmptyState title="No applications found">Add one, or press Track on a job.</EmptyState>}
        />
        <Pagination
          page={list.page}
          pageSize={list.pageSize}
          totalItems={list.totalItems}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          noun={['application', 'applications']}
        />
      </Card>

      <ApplicationFormModal open={formOpen} application={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this application?"
        description={deleting ? `${deleting.position} · ${deleting.company}` : undefined}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      >
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </>
  )
}
