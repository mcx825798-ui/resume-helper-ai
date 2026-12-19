import { render, screen, within } from '@testing-library/react'
import { DataTable, type Column } from './DataTable'

interface Row {
  id: string
  name: string
}

const columns: Column<Row>[] = [
  { header: 'Name', cell: (row) => row.name },
  { header: 'Actions', align: 'right', cell: (row) => <button>Edit {row.name}</button> },
]

const props = { columns, rowKey: (row: Row) => row.id, caption: 'People', empty: <p>Nobody here</p> }

describe('DataTable', () => {
  it('renders a labelled table with a header and a row per item', () => {
    render(<DataTable {...props} rows={[{ id: '1', name: 'Ann' }, { id: '2', name: 'Bob' }]} />)

    const table = screen.getByRole('table', { name: 'People' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Name', 'Actions'])
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getByRole('button', { name: 'Edit Bob' })).toBeInTheDocument()
  })

  it('shows the empty state instead of an empty table', () => {
    render(<DataTable {...props} rows={[]} />)
    expect(screen.getByText('Nobody here')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows a spinner while loading, even if there are no rows yet', () => {
    render(<DataTable {...props} rows={[]} loading />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('Nobody here')).not.toBeInTheDocument()
  })
})
