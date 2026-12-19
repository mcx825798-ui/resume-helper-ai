import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type ChangeEvent } from 'react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ConfirmDialog } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { formatBytes, formatDate } from '../../lib/format'
import type { Resume } from '../../lib/types'
import { fileProblem, FILE_RULES, uploadFile } from '../../lib/upload'

export function Resumes() {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState<Resume | null>(null)

  const resumes = useQuery({ queryKey: ['resumes', 'all'], queryFn: () => api.get<Resume[]>('/v1/resumes') })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['resumes'] })
    void queryClient.invalidateQueries({ queryKey: ['stats'] })
  }

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const fileKey = await uploadFile('resume', file)
      return api.post<Resume>('/v1/resumes', { fileKey, fileName: file.name })
    },
    onSuccess: () => {
      toast.success('Résumé uploaded.')
      refresh()
    },
    onError: (error) => setProblem(messageOf(error, 'The upload failed.')),
  })

  const download = useMutation({
    mutationFn: async (resume: Resume) => (await api.get<{ url: string }>(`/v1/resumes/${resume._id}`)).url,
    onSuccess: (url) => window.open(url, '_blank', 'noopener'),
    onError: (error) => toast.error(messageOf(error, 'Could not get the download link.')),
  })

  const remove = useMutation({
    mutationFn: (resume: Resume) => api.delete(`/v1/resumes/${resume._id}`),
    onSuccess: () => {
      toast.success('Résumé deleted.')
      setDeleting(null)
      refresh()
      void queryClient.invalidateQueries({ queryKey: ['analyses'] })
    },
    onError: (error) => {
      toast.error(messageOf(error, 'Could not delete the résumé.'))
      setDeleting(null)
    },
  })

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // allow choosing the same file again
    setProblem('')
    const message = fileProblem('resume', file)
    if (message) return setProblem(message)
    upload.mutate(file!)
  }

  const columns: Column<Resume>[] = [
    { header: 'File', cell: (resume) => <strong>{resume.fileName}</strong> },
    { header: 'Size', cell: (resume) => formatBytes(resume.fileSize) },
    { header: 'Uploaded', cell: (resume) => formatDate(resume.createdAt) },
    {
      header: 'Actions',
      align: 'right',
      cell: (resume) => (
        <div style={{ display: 'inline-flex', gap: 4 }}>
          <Button size="sm" variant="ghost" loading={download.isPending && download.variables?._id === resume._id} onClick={() => download.mutate(resume)}>
            Download
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleting(resume)} style={{ color: 'var(--danger)' }}>
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Résumés"
        description={`Upload the résumés you want to analyse. ${FILE_RULES.resume.hint}.`}
        actions={
          <>
            <input ref={input} type="file" hidden accept={FILE_RULES.resume.types.join(',')} aria-label="Résumé file" onChange={handleChange} />
            <Button loading={upload.isPending} onClick={() => input.current?.click()}>
              Upload résumé
            </Button>
          </>
        }
      />

      {problem && (
        <p role="alert" style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 8, background: 'var(--danger-soft)', color: 'var(--danger)' }}>
          {problem}
        </p>
      )}

      <Card style={{ padding: 0 }}>
        <DataTable
          caption="Your résumés"
          rows={resumes.data ?? []}
          columns={columns}
          rowKey={(resume) => resume._id}
          loading={resumes.isLoading}
          empty={<EmptyState title="No résumés yet">Upload a PDF to get started.</EmptyState>}
        />
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this résumé?"
        description={deleting?.fileName}
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      >
        <p>This permanently deletes the file, and every analysis made from it. It cannot be undone.</p>
      </ConfirmDialog>
    </>
  )
}
