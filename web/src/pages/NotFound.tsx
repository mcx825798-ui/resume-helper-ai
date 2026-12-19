import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'

export function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <EmptyState title="We could not find that page" action={<ButtonLink to="/">Go home</ButtonLink>}>
        The link may be old, or the page may have moved.
      </EmptyState>
    </div>
  )
}
