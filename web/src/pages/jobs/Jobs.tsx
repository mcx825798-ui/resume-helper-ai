import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { SearchInput } from '../../components/ui/SearchInput'
import { ConfirmDialog } from '../../components/ui/Modal'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import type { Job } from '../../lib/types'
import { usePagedList } from '../../lib/usePagedList'
import { AnalyseDialog } from './AnalyseDialog'
import { JobFormModal } from './JobFormModal'

export function Jobs() {
  const queryClient = useQueryClient()
  const list = usePagedList<Job>({ key: 'jobs', path: '/v1/jobs', listKey: 'jobs' })

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Job | null>(null)
  const [analysing, setAnalysing] = useState<Job | null>(null)
  const [deleting, setDeleting] = useState<Job | null>(null)

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    void queryClient.invalidateQueries({ queryKey: ['stats'] })
  }

  const track = useMutation({
    mutationFn: (job: Job) => api.post('/v1/applications', { company: job.company, position: job.title, jobId: job._id }),
    onSuccess: (_, job) => {
      toast.success(`Added “${job.title}” to your applications.`)
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (error) => toast.error(messageOf(error, 'Could not add the application.')),
  })

  const remove = useMutation({
    mutationFn: (job: Job) => api.delete(`/v1/jobs/${job._id}`),
    onSuccess: () => {
      toast.success('Job deleted.')
      setDeleting(null)
      // Deleting the last row of a page steps back a page.
      if (list.items.length === 1 && list.page > 1) list.setPage(list.page - 1)
      refresh()
    },
    onError: (error) => {
      toast.error(messageOf(error, 'Could not delete the job.'))
      setDeleting(null)
    },
  })

  const columns: Column<Job>[] = [
    {
      header: 'Job',
      cell: (job) => (
        <div>
          <strong>{job.url ? <a href={job.url} target="_blank" rel="noopener noreferrer">{job.title}</a> : job.title}</strong>
          <div style={{ color: 'var(--ink-soft)', fontSize: '0.875rem' }}>
            {job.company}
            {job.location ? ` · ${job.location}` : ''}
          </div>
        </div>
      ),
    },
    { header: 'Saved', cell: (job) => formatDate(job.createdAt) },
    {
      header: 'Actions',
      align: 'right',
      cell: (job) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <Button size="sm" onClick={() => setAnalysing(job)}>
            Analyse
          </Button>
          <Button size="sm" variant="ghost" loading={track.isPending && track.variables?._id === job._id} onClick={() => track.mutate(job)}>
            Track
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(job)
              setFormOpen(true)
            }}
          >
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(job)} style={{ color: 'var(--danger)' }}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Roles you are interested in. Analyse your résumé against one, or track it as an application."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            Add job
          </Button>
        }
      />

      <Card style={{ padding: 0 }}>
        <div style={{ display: 'flex', padding: 16 }}>
          <SearchInput label="Search jobs" placeholder="Search by title, company or location" onSearch={list.setKeyword} />
        </div>
        <DataTable
          caption="Your saved jobs"
          rows={list.items}
          columns={columns}
          rowKey={(job) => job._id}
          loading={list.isLoading}
          empty={<EmptyState title="No jobs yet">Add a job to start your list.</EmptyState>}
        />
        <Pagination
          page={list.page}
          pageSize={list.pageSize}
          totalItems={list.totalItems}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          noun={['job', 'jobs']}
        />
      </Card>

      <JobFormModal open={formOpen} job={editing} onClose={() => setFormOpen(false)} />
      <AnalyseDialog job={analysing} onClose={() => setAnalysing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this job?"
        description={deleting ? `${deleting.title} · ${deleting.company}` : undefined}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      >
        <p>Applications you already added from it are kept.</p>
      </ConfirmDialog>
    </>
  )
}
