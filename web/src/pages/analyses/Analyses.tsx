import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import toast from 'react-hot-toast'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ConfirmDialog } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import type { Analysis } from '../../lib/types'
import { usePagedList } from '../../lib/usePagedList'

export function AnalysisStatusBadge({ analysis }: { analysis: Pick<Analysis, 'status' | 'matchScore'> }) {
  if (analysis.status === 'completed') return <Badge tone="brand">{analysis.matchScore} / 100</Badge>
  if (analysis.status === 'failed') return <Badge tone="danger">Failed</Badge>
  return <Badge tone="warning">Running</Badge>
}

export function Analyses() {
  const queryClient = useQueryClient()
  const list = usePagedList<Analysis>({ key: 'analyses', path: '/v1/analyses', listKey: 'analyses' })
  const [deleting, setDeleting] = useState<Analysis | null>(null)

  const remove = useMutation({
    mutationFn: (analysis: Analysis) => api.delete(`/v1/analyses/${analysis._id}`),
    onSuccess: () => {
      toast.success('Analysis deleted.')
      setDeleting(null)
      if (list.items.length === 1 && list.page > 1) list.setPage(list.page - 1)
      void queryClient.invalidateQueries({ queryKey: ['analyses'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
    },
    onError: (error) => {
      toast.error(messageOf(error, 'Could not delete the analysis.'))
      setDeleting(null)
    },
  })

  const columns: Column<Analysis>[] = [
    {
      header: 'Job',
      cell: (analysis) => (
        <div>
          <Link to={`/app/analyses/${analysis._id}`}>
            <strong>{analysis.jobTitle}</strong>
          </Link>
          <div style={{ color: 'var(--ink-soft)', fontSize: '0.875rem' }}>{analysis.jobCompany}</div>
        </div>
      ),
    },
    { header: 'Résumé', cell: (analysis) => analysis.resumeName },
    { header: 'Result', cell: (analysis) => <AnalysisStatusBadge analysis={analysis} /> },
    { header: 'Date', cell: (analysis) => formatDate(analysis.createdAt) },
    {
      header: 'Actions',
      align: 'right',
      cell: (analysis) => (
        <Button size="sm" variant="ghost" onClick={() => setDeleting(analysis)} style={{ color: 'var(--danger)' }}>
          Delete
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Analyses"
        description={
          <>
            AI feedback on your résumé for each job. Start one from the <Link to="/app/jobs">Jobs</Link> page.
          </>
        }
      />
      <Card style={{ padding: 0 }}>
        <DataTable
          caption="Your analyses"
          rows={list.items}
          columns={columns}
          rowKey={(analysis) => analysis._id}
          loading={list.isLoading}
          empty={<EmptyState title="No analyses yet">Press Analyse on a job to get feedback on your résumé.</EmptyState>}
        />
        <Pagination
          page={list.page}
          pageSize={list.pageSize}
          totalItems={list.totalItems}
          onPageChange={list.setPage}
          onPageSizeChange={list.setPageSize}
          noun={['analysis', 'analyses']}
        />
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this analysis?"
        description={deleting ? `${deleting.jobTitle} · ${deleting.jobCompany}` : undefined}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      >
        <p>This cannot be undone.</p>
      </ConfirmDialog>
    </>
  )
}
