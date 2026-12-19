import { Badge, type Tone } from './ui/Badge'
import { STATUS_LABEL } from '../lib/labels'
import type { ApplicationStatus } from '../lib/types'

const TONE: Record<ApplicationStatus, Tone> = {
  applied: 'info',
  interviewing: 'warning',
  offer: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge>
}
