import { api } from './api'

export const FILE_RULES = {
  avatar: { types: ['image/jpeg', 'image/png'], maxSize: 5 * 1024 * 1024, hint: 'JPG or PNG, up to 5 MB' },
  resume: { types: ['application/pdf'], maxSize: 10 * 1024 * 1024, hint: 'PDF, up to 10 MB' },
} as const

export type UploadCategory = keyof typeof FILE_RULES

/** Check a file against the rules the server enforces. Returns '' when fine. */
export function fileProblem(category: UploadCategory, file: File | undefined): string {
  if (!file) return 'Please choose a file.'
  const rule = FILE_RULES[category]
  if (!(rule.types as readonly string[]).includes(file.type)) {
    return `Unsupported file type. Allowed: ${rule.hint}.`
  }
  if (file.size > rule.maxSize) return `That file is too large. Allowed: ${rule.hint}.`
  return ''
}

interface Presigned {
  url: string
  fields: Record<string, string>
  fileKey: string
}

/** Upload straight to storage with a short-lived signed form. Returns the file key. */
export async function uploadFile(category: UploadCategory, file: File): Promise<string> {
  const presigned = await api.post<Presigned>('/v1/upload/presigned-url', {
    category,
    contentType: file.type,
  })

  const form = new FormData()
  Object.entries(presigned.fields).forEach(([name, value]) => form.append(name, value))
  form.append('file', file) // the file must come last

  // Plain fetch: our API client would add an Authorization header the storage
  // service does not want.
  let response: Response
  try {
    response = await fetch(presigned.url, { method: 'POST', body: form })
  } catch {
    throw new Error('The upload failed. Please try again.')
  }
  if (!response.ok) {
    throw new Error('The storage service rejected the upload.')
  }
  return presigned.fileKey
}

/** Avatars come back as full URLs, but the download endpoint wants the key. */
export function keyFromUrl(value?: string): string {
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) {
    try {
      return decodeURIComponent(new URL(value).pathname.replace(/^\//, ''))
    } catch {
      return ''
    }
  }
  return value
}
