import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Icon } from '../components/ui/Icon'
import { PageHeader } from '../components/ui/PageHeader'
import { PageSpinner } from '../components/ui/Spinner'
import { StatusBadge } from '../components/StatusBadge'
import { api } from '../lib/api'
import { useUser } from '../lib/auth-context'
import { formatDate } from '../lib/format'
import type { Analysis, Application, Stats } from '../lib/types'
import styles from './Dashboard.module.css'

export function Dashboard() {
  const user = useUser()

  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api.get<Stats>('/v1/stats') })
  const applications = useQuery({
    queryKey: ['applications', 'recent'],
    queryFn: async () => (await api.get<{ applications: Application[] }>('/v1/applications', { limit: 5 })).applications,
  })
  const analyses = useQuery({
    queryKey: ['analyses', 'recent'],
    queryFn: async () => (await api.get<{ analyses: Analysis[] }>('/v1/analyses', { limit: 5 })).analyses,
  })

  if (stats.isLoading) return <PageSpinner />
  if (stats.isError || !stats.data) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card role="alert">We could not load your dashboard. Please refresh the page.</Card>
      </>
    )
  }

  const data = stats.data
  const firstName = user.fullName.trim().split(/\s+/)[0]

  // What to do next, in order, until the basics are in place.
  const steps = [
    { done: data.resumes > 0, label: 'Upload your résumé', to: '/app/resumes' },
    { done: data.jobs > 0, label: 'Save a job you are interested in', to: '/app/jobs' },
    { done: data.analyses.total > 0, label: 'Analyse your résumé against that job', to: '/app/jobs' },
  ]
  const finished = steps.every((step) => step.done)

  const cards = [
    { label: 'Saved jobs', value: data.jobs, to: '/app/jobs' },
    { label: 'Applications', value: data.applications.total, to: '/app/applications' },
    { label: 'Interviewing', value: data.applications.byStatus.interviewing, to: '/app/applications' },
    { label: 'Average match', value: data.analyses.averageScore === null ? '—' : `${data.analyses.averageScore}`, to: '/app/analyses' },
  ]

  return (
    <>
      <PageHeader title={`Hello, ${firstName}`} description="Here is where your job search stands." />

      <ul className={styles.stats}>
        {cards.map((card) => (
          <li key={card.label}>
            <Link to={card.to} className={styles.stat}>
              <span className={styles.value}>{card.value}</span>
              <span className={styles.label}>{card.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      {!finished && (
        <Card className={styles.gettingStarted}>
          <h2>Get started</h2>
          <ol>
            {steps.map((step) => (
              <li key={step.label} className={step.done ? styles.done : undefined}>
                <span className={styles.tick}>{step.done && <Icon name="check" size={14} />}</span>
                {step.done ? <span>{step.label}</span> : <Link to={step.to}>{step.label}</Link>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className={styles.columns}>
        <Card>
          <div className={styles.cardHead}>
            <h2>Recent applications</h2>
            <ButtonLink to="/app/applications" variant="ghost" size="sm">
              View all
            </ButtonLink>
          </div>
          {applications.data && applications.data.length > 0 ? (
            <ul className={styles.list}>
              {applications.data.map((application) => (
                <li key={application._id}>
                  <div>
                    <strong>{application.position}</strong>
                    <span>
                      {application.company} · {formatDate(application.appliedAt)}
                    </span>
                  </div>
                  <StatusBadge status={application.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>No applications yet.</p>
          )}
        </Card>

        <Card>
          <div className={styles.cardHead}>
            <h2>Recent analyses</h2>
            <ButtonLink to="/app/analyses" variant="ghost" size="sm">
              View all
            </ButtonLink>
          </div>
          {analyses.data && analyses.data.length > 0 ? (
            <ul className={styles.list}>
              {analyses.data.map((analysis) => (
                <li key={analysis._id}>
                  <div>
                    <Link to={`/app/analyses/${analysis._id}`}>
                      <strong>{analysis.jobTitle}</strong>
                    </Link>
                    <span>
                      {analysis.jobCompany} · {formatDate(analysis.createdAt)}
                    </span>
                  </div>
                  {analysis.status === 'completed' ? (
                    <Badge tone="brand">{analysis.matchScore} / 100</Badge>
                  ) : (
                    <Badge tone={analysis.status === 'failed' ? 'danger' : 'warning'}>{analysis.status === 'failed' ? 'Failed' : 'Running'}</Badge>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>No analyses yet. Press Analyse on a job to start one.</p>
          )}
        </Card>
      </div>
    </>
  )
}
