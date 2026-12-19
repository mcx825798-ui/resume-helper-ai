import type { ReactNode } from 'react'
import { PageSpinner } from './Spinner'
import styles from './DataTable.module.css'

export interface Column<Row> {
  header: string
  cell: (row: Row) => ReactNode
  /** Right-align, for actions. */
  align?: 'right'
}

interface Props<Row> {
  rows: Row[]
  columns: Column<Row>[]
  rowKey: (row: Row) => string
  loading?: boolean
  empty: ReactNode
  caption: string
}

export function DataTable<Row>({ rows, columns, rowKey, loading, empty, caption }: Props<Row>) {
  if (loading) return <PageSpinner />
  if (rows.length === 0) return <>{empty}</>

  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col" className={column.align === 'right' ? styles.right : undefined}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.header} className={column.align === 'right' ? styles.right : undefined}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
