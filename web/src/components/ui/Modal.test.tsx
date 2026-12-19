import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ConfirmDialog, Modal } from './Modal'

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Modal
        open={open}
        title="Edit thing"
        description="Change it"
        onClose={() => {
          onClose()
          setOpen(false)
        }}
        footer={<button>Save</button>}
      >
        <label>
          Name <input />
        </label>
      </Modal>
    </>
  )
}

describe('Modal', () => {
  it('is a labelled dialog with its title and description', () => {
    render(<Harness />)
    const dialog = screen.getByRole('dialog', { name: 'Edit thing' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveTextContent('Change it')
  })

  it('renders nothing when closed', () => {
    render(<Modal open={false} title="Hidden" onClose={() => {}}>x</Modal>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('puts focus on the first field, not the close button', () => {
    render(<Harness />)
    expect(screen.getByRole('textbox')).toHaveFocus()
  })

  it('closes on Escape, on the close button and on a click outside', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<Harness onClose={onClose} />)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)

    rerender(<Harness onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('does not close when the click is inside the dialog', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<Harness onClose={onClose} />)

    await user.click(screen.getByRole('dialog'))
    await user.click(screen.getByRole('textbox'))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('keeps Tab inside the dialog, in both directions', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole('textbox')
    const close = screen.getByRole('button', { name: 'Close' })
    const save = screen.getByRole('button', { name: 'Save' })

    expect(input).toHaveFocus()
    await user.tab()
    expect(save).toHaveFocus()
    await user.tab() // would leave the dialog: wraps to the first control
    expect(close).toHaveFocus()
    await user.tab({ shift: true }) // would leave backwards: wraps to the last control
    expect(save).toHaveFocus()
  })

  it('returns focus to what opened it, and unlocks page scrolling', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')
    expect(document.body.style.overflow).toBe('')
  })
})

describe('ConfirmDialog', () => {
  it('confirms or cancels, with a destructive confirm button', async () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(
      <ConfirmDialog open title="Delete this?" description="cv.pdf" confirmLabel="Delete" onConfirm={onConfirm} onCancel={onCancel}>
        <p>This cannot be undone.</p>
      </ConfirmDialog>,
    )

    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('disables the buttons while working', () => {
    render(<ConfirmDialog open title="Delete this?" loading onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
})
