import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/ui/Button'
import { SelectField } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api } from '../../lib/api'
import { useUser } from '../../lib/auth-context'
import { messageOf } from '../../lib/errors'
import type { Analysis, Job, Resume } from '../../lib/types'

// Remember, per person, that they have read the notice about sharing their data.
const consentKey = (userId: string) => `resume-helper-ai.aiConsent.${userId}`

export function AnalyseDialog({ job, onClose }: { job: Job | null; onClose: () => void }) {
  return job ? <Dialog key={job._id} job={job} onClose={onClose} /> : null
}

function Dialog({ job, onClose }: { job: Job; onClose: () => void }) {
  const user = useUser()
  const navigate = useNavigate()

  const resumes = useQuery({ queryKey: ['resumes', 'all'], queryFn: () => api.get<Resume[]>('/v1/resumes') })
  const [chosen, setChosen] = useState('')
  const [consented, setConsented] = useState(() => localStorage.getItem(consentKey(user._id)) === 'yes')
  const [error, setError] = useState('')

  // Default to the newest résumé until the person picks another.
  const resumeId = chosen || resumes.data?.[0]?._id || ''

  const start = useMutation({
    mutationFn: () => api.post<Analysis>('/v1/analyses', { resumeId, jobId: job._id }),
    onSuccess: (analysis) => {
      localStorage.setItem(consentKey(user._id), 'yes')
      onClose()
      navigate(`/app/analyses/${analysis._id}`)
    },
    onError: (caught) => setError(messageOf(caught, 'Could not start the analysis.')),
  })

  function handleStart() {
    setError('')
    if (!resumeId) return setError('Choose a résumé.')
    if (!consented) return setError('Please confirm that you are happy for your résumé to be analysed.')
    start.mutate()
  }

  const noResumes = resumes.isSuccess && resumes.data.length === 0

  return (
    <Modal
      open
      title="Analyse with AI"
      description={`${job.title} · ${job.company}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleStart} loading={start.isPending} disabled={resumes.isLoading || noResumes}>
            Start analysis
          </Button>
        </>
      }
    >
      {resumes.isLoading && <p>Loading your résumés…</p>}

      {noResumes && (
        <p>
          You have no résumés yet. <Link to="/app/resumes">Upload a PDF résumé</Link> first, then come back.
        </p>
      )}

      {resumes.isSuccess && !noResumes && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SelectField label="Résumé" value={resumeId} onChange={(event) => setChosen(event.target.value)}>
            {resumes.data.map((resume) => (
              <option key={resume._id} value={resume._id}>
                {resume.fileName}
              </option>
            ))}
          </SelectField>

          <p style={{ color: 'var(--ink-soft)', fontSize: '0.9375rem' }}>
            The text of your résumé and this job will be sent to an AI service to write the analysis, and we ask the
            service not to keep it. AI suggestions can be wrong, so check them before you use them.
          </p>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={consented}
              onChange={(event) => setConsented(event.target.checked)}
              style={{ width: 18, height: 18 }}
            />
            I understand and want to continue
          </label>
        </div>
      )}

      {error && (
        <p role="alert" style={{ marginTop: 12, color: 'var(--danger)', fontSize: '0.9375rem' }}>
          {error}
        </p>
      )}
    </Modal>
  )
}
