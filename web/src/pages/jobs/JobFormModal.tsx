import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { TextAreaField, TextField } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import type { Job } from '../../lib/types'

interface Props {
  open: boolean
  /** The job being edited, or null to add a new one. */
  job: Job | null
  onClose: () => void
}

const fromJob = (job: Job | null) => ({
  title: job?.title ?? '',
  company: job?.company ?? '',
  location: job?.location ?? '',
  url: job?.url ?? '',
  description: job?.description ?? '',
})

export function JobFormModal({ open, job, onClose }: Props) {
  // Remount the form whenever a different job (or "new") is opened.
  return open ? <Form key={job?._id ?? 'new'} job={job} onClose={onClose} /> : null
}

function Form({ job, onClose }: { job: Job | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(fromJob(job))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const save = useMutation({
    mutationFn: (body: typeof values) => (job ? api.patch<Job>(`/v1/jobs/${job._id}`, body) : api.post<Job>('/v1/jobs', body)),
    onSuccess: () => {
      toast.success(job ? 'Job updated.' : 'Job saved.')
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      onClose()
    },
    onError: (error) => setErrors({ form: messageOf(error, 'Could not save the job.') }),
  })

  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!values.title.trim()) next.title = 'Enter the job title.'
    if (!values.company.trim()) next.company = 'Enter the company.'
    if (values.url.trim() && !/^https?:\/\/\S+$/i.test(values.url.trim())) next.url = 'The link must start with http:// or https://'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    save.mutate({
      title: values.title.trim(),
      company: values.company.trim(),
      location: values.location.trim(),
      url: values.url.trim(),
      description: values.description.trim(),
    })
  }

  return (
    <Modal
      open
      title={job ? 'Edit job' : 'Add a job'}
      description="The details of a role you want to keep."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="job-form" loading={save.isPending}>
            Save job
          </Button>
        </>
      }
    >
      <form id="job-form" onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <TextField label="Job title" value={values.title} onChange={set('title')} error={errors.title} />
        <TextField label="Company" value={values.company} onChange={set('company')} error={errors.company} />
        <TextField label="Location" value={values.location} onChange={set('location')} />
        <TextField label="Link to the posting" placeholder="https://" value={values.url} onChange={set('url')} error={errors.url} />
        <TextAreaField
          label="Job description"
          hint="Paste the description: the more of it, the better the résumé analysis."
          rows={6}
          value={values.description}
          onChange={set('description')}
        />
        {errors.form && (
          <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.9375rem' }}>
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
