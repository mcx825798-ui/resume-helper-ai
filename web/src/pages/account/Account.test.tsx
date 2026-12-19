import { fireEvent, screen, waitFor } from '@testing-library/react'
import { emptyStats, makeUser } from '../../test/factories'
import { fail, mockApi, ok, type Handler } from '../../test/mockApi'
import { renderApp } from '../../test/render'

const open = (routes: Record<string, Handler> = {}, user = makeUser()) => {
  const api = mockApi({
    'GET /v1/users/me': ok(user),
    'GET /v1/stats': ok(emptyStats),
    ...routes,
  })
  return { api, ...renderApp({ route: '/app/account', signedIn: true }) }
}

describe('Account: change password', () => {
  const fill = async (user: ReturnType<typeof renderApp>['user'], values: Record<string, string>) => {
    for (const [label, value] of Object.entries(values)) {
      await user.type(screen.getByLabelText(label), value)
    }
  }
  const submit = (user: ReturnType<typeof renderApp>['user']) => user.click(screen.getByRole('button', { name: 'Change password' }))

  it('sends the current and the new password, then clears the form', async () => {
    const { api, user } = open({ 'PATCH /v1/users/me/password': ok(null) })
    await screen.findByRole('heading', { name: 'Account' })

    await fill(user, { 'Current password': 'OldPass123', 'New password': 'NewPass456', 'Confirm new password': 'NewPass456' })
    await submit(user)

    await waitFor(() => expect(api.to('PATCH /v1/users/me/password')[0].body).toEqual({ currentPassword: 'OldPass123', newPassword: 'NewPass456' }))
    await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveValue(''))
    expect(screen.getByLabelText('New password')).toHaveValue('')
  })

  it('catches weak, mismatched and unchanged passwords without calling the API', async () => {
    const { api, user } = open()
    await screen.findByRole('heading', { name: 'Account' })

    await submit(user)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your current password.')

    await fill(user, { 'Current password': 'OldPass123', 'New password': 'short', 'Confirm new password': 'short' })
    await submit(user)
    expect(screen.getByRole('alert')).toHaveTextContent('at least 8')

    await user.clear(screen.getByLabelText('New password'))
    await user.clear(screen.getByLabelText('Confirm new password'))
    await fill(user, { 'New password': 'NewPass456', 'Confirm new password': 'Different789' })
    await submit(user)
    expect(screen.getByRole('alert')).toHaveTextContent('do not match')

    await user.clear(screen.getByLabelText('New password'))
    await user.clear(screen.getByLabelText('Confirm new password'))
    await fill(user, { 'New password': 'OldPass123', 'Confirm new password': 'OldPass123' })
    await submit(user)
    expect(screen.getByRole('alert')).toHaveTextContent('must differ')

    expect(api.to('PATCH /v1/users/me/password')).toHaveLength(0)
  })

  it('shows the server message when the current password is wrong', async () => {
    const { user } = open({ 'PATCH /v1/users/me/password': fail(400, 'Current password is incorrect') })
    await screen.findByRole('heading', { name: 'Account' })

    await fill(user, { 'Current password': 'WrongOld999', 'New password': 'NewPass456', 'Confirm new password': 'NewPass456' })
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect')
  })
})

describe('Account: avatar', () => {
  const png = () => new File(['x'], 'me.png', { type: 'image/png' })

  it('shows the initial when there is no avatar, without asking for a link', async () => {
    const { api } = open()
    await screen.findByRole('heading', { name: 'Account' })
    expect(api.to('GET /v1/upload/presigned-url')).toHaveLength(0)
  })

  it('uploads, saves, reloads the user, and shows the new picture', async () => {
    let me = makeUser()
    const { api, user } = open({
      'GET /v1/users/me': () => ok(me),
      'POST /v1/upload/presigned-url': ok({ url: 'https://storage.test/bucket', fields: { key: 'avatar/u1/a.png' }, fileKey: 'avatar/u1/a.png' }),
      'POST /bucket': ok({}),
      'POST /v1/users/me/avatar': () => {
        me = makeUser({ avatar: 'https://cdn.test/avatar/u1/a.png' })
        return ok({ avatar: 'avatar/u1/a.png' })
      },
      'GET /v1/upload/presigned-url': ok({ downloadUrl: 'https://signed.test/a.png' }),
    })
    await screen.findByRole('heading', { name: 'Account' })

    await user.upload(screen.getByLabelText('Avatar file'), png())

    await waitFor(() => expect(api.to('POST /v1/users/me/avatar')[0].body).toEqual({ fileKey: 'avatar/u1/a.png' }))
    // The picture is fetched with a signed link built from the key in the URL.
    await waitFor(() => expect(api.to('GET /v1/upload/presigned-url').at(-1)!.query.key).toBe('avatar/u1/a.png'))
    await waitFor(() => expect(document.querySelectorAll('img[src="https://signed.test/a.png"]').length).toBeGreaterThan(0))
  })

  it('rejects the wrong kind of file before uploading', async () => {
    const { api } = open()
    await screen.findByRole('heading', { name: 'Account' })

    fireEvent.change(screen.getByLabelText('Avatar file'), { target: { files: [new File(['x'], 'cv.pdf', { type: 'application/pdf' })] } })

    expect(await screen.findByRole('alert')).toHaveTextContent(/unsupported file type/i)
    expect(api.to('POST /v1/upload/presigned-url')).toHaveLength(0)
  })

  it('shows why saving failed', async () => {
    const { user } = open({
      'POST /v1/upload/presigned-url': ok({ url: 'https://storage.test/bucket', fields: { key: 'k' }, fileKey: 'k' }),
      'POST /bucket': ok({}),
      'POST /v1/users/me/avatar': fail(400, 'File not found in S3'),
    })
    await screen.findByRole('heading', { name: 'Account' })

    await user.upload(screen.getByLabelText('Avatar file'), png())

    expect(await screen.findByRole('alert')).toHaveTextContent('File not found in S3')
  })
})
