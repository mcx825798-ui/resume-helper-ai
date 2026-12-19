import { Button } from './Button'
import styles from './Pagination.module.css'

const PAGE_SIZES = [5, 10, 20, 50]

interface Props {
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  /** Singular and plural nouns for the summary, e.g. 'job', 'jobs'. */
  noun: [string, string]
}

export function Pagination({ page, pageSize, totalItems, onPageChange, onPageSizeChange, noun }: Props) {
  const pages = Math.max(1, Math.ceil(totalItems / pageSize))
  const first = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, totalItems)

  return (
    <nav className={styles.bar} aria-label="Pagination">
      <p className={styles.summary}>
        {totalItems === 0 ? `No ${noun[1]}` : `${first}–${last} of ${totalItems} ${totalItems === 1 ? noun[0] : noun[1]}`}
      </p>
      <div className={styles.controls}>
        <label className={styles.size}>
          Rows
          <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span className={styles.page} aria-current="page">
          Page {page} of {pages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
