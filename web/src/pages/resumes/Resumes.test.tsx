import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { emptyStats, makeResume, makeUser } from '../../test/factories'
import { fail, mockApi, ok, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const open = (routes: Record<string, Handler> = {}) => {
  const api = mockApi({
    'GET /v1/users/me': ok(makeUser()),
    'GET /v1/resumes': ok([makeResume()]),
    'GET /v1/stats': ok(emptyStats),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/resumes', signedIn: true }) }
}

const pdf = () => new File(['%PDF-1.4'], 'new-cv.pdf', { type: 'application/pdf' })

describe('Résumés', () => {
  it('lists the résumés with a readable size', async () => {
    open()
    expect(await screen.findByText('cv.pdf')).toBeInTheDocument()
    expect(screen.getByText('2.0 KB')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    open({ 'GET /v1/resumes': ok([]) })
    expect(await screen.findByText('No résumés yet')).toBeInTheDocument()
  })

  describe('uploading', () => {
    it('sends the file to storage, saves it, and refreshes the list', async () => {
      const { api, user } = open({
        'POST /v1/upload/presigned-url': ok({ url: 'https://storage.test/bucket', fields: { key: 'resume/u1/abc.pdf' }, fileKey: 'resume/u1/abc.pdf' }),
        'POST /bucket': ok({}),
        'POST /v1/resumes': ok(makeResume({ _id: 'r2', fileName: 'new-cv.pdf' }), 201),
      })
      await screen.findByText('cv.pdf')
      const loads = api.to('GET /v1/resumes').length

      await user.upload(screen.getByLabelText('Résumé file'), pdf())

      await waitFor(() => expect(api.to('POST /v1/resumes')).toHaveLength(1))
      expect(api.to('POST /v1/upload/presigned-url')[0].body).toEqual({ category: 'resume', contentType: 'application/pdf' })
      expect(api.to('POST /v1/resumes')[0].body).toEqual({ fileKey: 'resume/u1/abc.pdf', fileName: 'new-cv.pdf' })
      await waitFor(() => expect(api.to('GET /v1/resumes').length).toBeGreaterThan(loads))
    })

    it('rejects something that is not a PDF before uploading', async () => {
      const { api } = open()
      await screen.findByText('cv.pdf')

      // fireEvent skips the file picker's own "accept" filter, as a drag-and-drop would.
      fireEvent.change(screen.getByLabelText('Résumé file'), { target: { files: [new File(['x'], 'pic.png', { type: 'image/png' })] } })

      expect(await screen.findByRole('alert')).toHaveTextContent(/unsupported file type/i)
      expect(api.to('POST /v1/upload/presigned-url')).toHaveLength(0)
    })

    it('shows why the upload failed', async () => {
      const { user } = open({ 'POST /v1/upload/presigned-url': fail(400, 'File type not allowed') })
      await screen.findByText('cv.pdf')

      await user.upload(screen.getByLabelText('Résumé file'), pdf())

      expect(await screen.findByRole('alert')).toHaveTextContent('File type not allowed')
    })

    it('shows the server message when saving the résumé fails', async () => {
      const { user } = open({
        'POST /v1/upload/presigned-url': ok({ url: 'https://storage.test/bucket', fields: { key: 'k' }, fileKey: 'k' }),
        'POST /bucket': ok({}),
        'POST /v1/resumes': fail(404, 'File not found in S3'),
      })
      await screen.findByText('cv.pdf')

      await user.upload(screen.getByLabelText('Résumé file'), pdf())

      expect(await screen.findByRole('alert')).toHaveTextContent('File not found in S3')
    })
  })

  it('opens the signed download link in a new tab', async () => {
    const open_ = vi.spyOn(window, 'open').mockImplementation(() => null)
    const { user } = open({ 'GET /v1/resumes/r1': ok({ url: 'https://signed.test/cv.pdf' }) })
    await screen.findByText('cv.pdf')

    await user.click(screen.getByRole('button', { name: 'Download' }))

    await waitFor(() => expect(open_).toHaveBeenCalledWith('https://signed.test/cv.pdf', '_blank', 'noopener'))
  })

  it('warns that deleting also removes its analyses, and deletes only once confirmed', async () => {
    const { api, user } = open({ 'DELETE /v1/resumes/r1': ok(null) })
    await screen.findByText('cv.pdf')

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete this résumé?' })
    expect(dialog).toHaveTextContent(/every analysis made from it/i)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(api.to('DELETE /v1/resumes/r1')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.to('DELETE /v1/resumes/r1')).toHaveLength(1))
  })
})
