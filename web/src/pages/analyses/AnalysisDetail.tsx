import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import toast from 'react-hot-toast'
import { Badge } from '../../components/ui/Badge'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { PageSpinner, Spinner } from '../../components/ui/Spinner'
import { ApiError, api } from '../../lib/api'
import { formatDate } from '../../lib/format'
import type { Analysis, AnalysisResult, Rewrite } from '../../lib/types'
import styles from './AnalysisDetail.module.css'

const POLL_MS = 2000

const scoreTone = (score: number) => (score >= 70 ? styles.good : score >= 50 ? styles.fair : styles.poor)

function Chips({ items, tone }: { items: string[]; tone: 'matched' | 'missing' }) {
  if (items.length === 0) return <p className={styles.none}>None.</p>
  return (
    <ul className={styles.chips}>
      {items.map((item) => (
        <li key={item} className={styles[tone]}>
          {item}
        </li>
      ))}
    </ul>
  )
}

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return <p className={styles.none}>None.</p>
  return (
    <ul className={styles.bullets}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

/** Things in a rewrite that the résumé does not support. */
function flagsFor(rewrite: Rewrite): string[] {
  const flags: string[] = []
  if (!rewrite.verified) flags.push('We could not find this text in your résumé')
  const unsupported = [...(rewrite.newTerms ?? []), ...(rewrite.newNumbers ?? [])]
  if (unsupported.length > 0) flags.push(`Not in your résumé: ${unsupported.join(', ')}`)
  if (rewrite.newClaims?.length > 0) flags.push(`Stronger claim than your text: ${rewrite.newClaims.join(', ')}`)
  return flags
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Copied.')
  } catch {
    toast.error('Could not copy. Select the text and copy it instead.')
  }
}

function Result({ result }: { result: AnalysisResult }) {
  const titles = Object.fromEntries(result.guidelines.map((guideline) => [guideline.id, guideline.title]))

  return (
    <>
      <Card className={styles.scoreCard}>
        <div className={`${styles.score} ${scoreTone(result.matchScore)}`} role="img" aria-label={`Match score ${result.matchScore} out of 100`}>
          <strong>{result.matchScore}</strong>
          <span>/ 100</span>
        </div>
        <div>
          <h2>Match score</h2>
          <p>{result.summary}</p>
        </div>
      </Card>

      <p className={styles.disclaimer}>
        AI suggestions can be wrong or too generous. Only use a change if it is true for you, and never add experience you
        do not have.
      </p>

      {result.warnings.length > 0 && (
        <div className={styles.warning} role="alert">
          {result.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      )}

      <div className={styles.grid}>
        <Card>
          <h3>Keywords you match</h3>
          <Chips items={result.matchedKeywords} tone="matched" />
        </Card>
        <Card>
          <h3>Keywords to add if you have them</h3>
          <Chips items={result.missingKeywords} tone="missing" />
        </Card>
        <Card>
          <h3>Strengths</h3>
          <Bullets items={result.strengths} />
        </Card>
        <Card>
          <h3>Gaps</h3>
          <Bullets items={result.gaps} />
        </Card>
      </div>

      <Card className={styles.section}>
        <h3>Suggested rewrites</h3>
        {result.rewrites.length === 0 && <p className={styles.none}>No rewrites were suggested.</p>}
        {result.rewrites.map((rewrite, index) => (
          <article key={`${rewrite.section}-${index}`} className={styles.rewrite}>
            <p className={styles.where}>{rewrite.section}</p>
            <p className={styles.label}>Your text</p>
            <p className={styles.original}>{rewrite.original}</p>
            <p className={styles.label}>Suggested</p>
            <p className={styles.suggested}>{rewrite.rewritten}</p>
            {rewrite.reason && <p className={styles.reason}>{rewrite.reason}</p>}
            {titles[rewrite.guidelineId] && <p className={styles.source}>Based on: {titles[rewrite.guidelineId]}</p>}
            <div className={styles.footer}>
              {flagsFor(rewrite).map((flag) => (
                <Badge key={flag} tone="warning">
                  {flag}
                </Badge>
              ))}
              <Button size="sm" variant="ghost" onClick={() => void copy(rewrite.rewritten)} className={styles.copy}>
                Copy suggestion
              </Button>
            </div>
          </article>
        ))}
      </Card>

      {result.guidelines.length > 0 && (
        <Card className={styles.section}>
          <h3>Résumé advice used</h3>
          <p className={styles.none}>These tips from the résumé guide were considered for this job.</p>
          <ul className={styles.bullets}>
            {result.guidelines.map((guideline) => (
              <li key={guideline.id}>{guideline.title}</li>
            ))}
          </ul>
        </Card>
      )}

      {result.suggestedAdditions.length > 0 && (
        <Card className={styles.section}>
          <h3>Worth adding, if true</h3>
          <Bullets items={result.suggestedAdditions} />
        </Card>
      )}
    </>
  )
}

export function AnalysisDetail() {
  const { id = '' } = useParams()

  const query = useQuery({
    queryKey: ['analysis', id],
    queryFn: () => api.get<Analysis>(`/v1/analyses/${id}`),
    // Keep asking while it is still running.
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? POLL_MS : false),
  })

  if (query.isLoading) return <PageSpinner />

  if (query.isError || !query.data) {
    const missing = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 400)
    return (
      <Card>
        <h2>{missing ? 'Analysis not found' : 'Could not load this analysis'}</h2>
        <p style={{ margin: '8px 0 16px' }}>{missing ? 'It may have been deleted.' : 'Please try again in a moment.'}</p>
        <Link to="/app/analyses">Back to analyses</Link>
      </Card>
    )
  }

  const analysis = query.data

  return (
    <>
      <PageHeader
        title={`${analysis.jobTitle} · ${analysis.jobCompany}`}
        description={`Résumé: ${analysis.resumeName} · ${formatDate(analysis.createdAt)}`}
        actions={
          <ButtonLink to="/app/analyses" variant="secondary">
            All analyses
          </ButtonLink>
        }
      />

      {analysis.status === 'pending' && (
        <Card className={styles.progress} role="status">
          <Spinner label="Analysing" />
          <div>
            <h2>Analysing your résumé…</h2>
            <p>This can take a minute or two. You can leave this page and come back.</p>
          </div>
        </Card>
      )}

      {analysis.status === 'failed' && (
        <Card className={styles.failed} role="alert">
          <h2>The analysis did not finish</h2>
          <p>{analysis.error || 'Something went wrong.'}</p>
          <ButtonLink to="/app/jobs">Back to jobs</ButtonLink>
        </Card>
      )}

      {analysis.status === 'completed' && analysis.result && <Result result={analysis.result} />}
    </>
  )
}
