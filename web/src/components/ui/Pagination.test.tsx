import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pagination } from './Pagination'

const setup = (props: Partial<Parameters<typeof Pagination>[0]> = {}) => {
  const onPageChange = vi.fn()
  const onPageSizeChange = vi.fn()
  render(
    <Pagination page={1} pageSize={5} totalItems={12} noun={['job', 'jobs']} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} {...props} />,
  )
  return { onPageChange, onPageSizeChange, user: userEvent.setup() }
}

describe('Pagination', () => {
  it('summarises the visible range and the page', () => {
    setup({ page: 2 })
    expect(screen.getByText('6–10 of 12 jobs')).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  })

  it('uses the singular for one item and a clear message for none', () => {
    const { unmount } = render(
      <Pagination page={1} pageSize={5} totalItems={1} noun={['job', 'jobs']} onPageChange={() => {}} onPageSizeChange={() => {}} />,
    )
    expect(screen.getByText('1–1 of 1 job')).toBeInTheDocument()
    unmount()
    render(<Pagination page={1} pageSize={5} totalItems={0} noun={['job', 'jobs']} onPageChange={() => {}} onPageSizeChange={() => {}} />)
    expect(screen.getByText('No jobs')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument()
  })

  it('disables Previous on the first page and Next on the last', () => {
    const first = render(<Pagination page={1} pageSize={5} totalItems={12} noun={['job', 'jobs']} onPageChange={() => {}} onPageSizeChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    first.unmount()

    render(<Pagination page={3} pageSize={5} totalItems={12} noun={['job', 'jobs']} onPageChange={() => {}} onPageSizeChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('reports page and page-size changes', async () => {
    const { onPageChange, onPageSizeChange, user } = setup({ page: 2 })

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPageChange).toHaveBeenLastCalledWith(3)
    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onPageChange).toHaveBeenLastCalledWith(1)
    await user.selectOptions(screen.getByLabelText('Rows'), '20')
    expect(onPageSizeChange).toHaveBeenCalledWith(20)
  })
})
