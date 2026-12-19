import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api } from '../../lib/api'
import { messageOf } from '../../lib/errors'
import { STATUS_LABEL } from '../../lib/labels'
import { APPLICATION_STATUSES, type Application, type ApplicationStatus } from '../../lib/types'

interface Props {
  open: boolean
  /** The application being edited, or null to add a new one. */
  application: Application | null
  onClose: () => void
}

const today = () => new Date().toISOString().slice(0, 10)

const fromApplication = (application: Application | null) => ({
  company: application?.company ?? '',
  position: application?.position ?? '',
  status: (application?.status ?? 'applied') as ApplicationStatus,
  appliedAt: application?.appliedAt ? application.appliedAt.slice(0, 10) : today(),
  notes: application?.notes ?? '',
})

export function ApplicationFormModal({ open, application, onClose }: Props) {
  return open ? <Form key={application?._id ?? 'new'} application={application} onClose={onClose} /> : null
}

function Form({ application, onClose }: { application: Application | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(fromApplication(application))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const save = useMutation({
    mutationFn: (body: typeof values) =>
      application ? api.patch<Application>(`/v1/applications/${application._id}`, body) : api.post<Application>('/v1/applications', body),
    onSuccess: () => {
      toast.success(application ? 'Application updated.' : 'Application added.')
      void queryClient.invalidateQueries({ queryKey: ['applications'] })
      void queryClient.invalidateQueries({ queryKey: ['stats'] })
      onClose()
    },
    onError: (error) => setErrors({ form: messageOf(error, 'Could not save the application.') }),
  })

  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!values.company.trim()) next.company = 'Enter the company.'
    if (!values.position.trim()) next.position = 'Enter the position.'
    if (!values.appliedAt) next.appliedAt = 'Choose the date you applied.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    save.mutate({ ...values, company: values.company.trim(), position: values.position.trim(), notes: values.notes.trim() })
  }

  return (
    <Modal
      open
      title={application ? 'Edit application' : 'Add an application'}
      description="Where you applied and how it is going."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="application-form" loading={save.isPending}>
            Save application
          </Button>
        </>
      }
    >
      <form id="application-form" onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <TextField label="Company" value={values.company} onChange={set('company')} error={errors.company} />
        <TextField label="Position" value={values.position} onChange={set('position')} error={errors.position} />
        <SelectField label="Status" value={values.status} onChange={set('status')}>
          {APPLICATION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </SelectField>
        <TextField label="Applied on" type="date" value={values.appliedAt} onChange={set('appliedAt')} error={errors.appliedAt} />
        <TextAreaField label="Notes" value={values.notes} onChange={set('notes')} />
        {errors.form && (
          <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.9375rem' }}>
            {errors.form}
          </p>
        )}
      </form>
    </Modal>
  )
}
