import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { keyFromUrl } from '../../lib/upload'
import type { User } from '../../lib/types'
import styles from './Avatar.module.css'

/**
 * The avatar lives in a private bucket, so ask the API for a short-lived
 * signed link. Falls back to the person's initial.
 */
export function Avatar({ user, size = 36 }: { user: Pick<User, 'fullName' | 'avatar'>; size?: number }) {
  const key = keyFromUrl(user.avatar)
  const { data: src } = useQuery({
    queryKey: ['avatar', key],
    queryFn: async () => (await api.get<{ downloadUrl: string }>('/v1/upload/presigned-url', { key })).downloadUrl,
    enabled: Boolean(key),
    staleTime: 30 * 60 * 1000,
    retry: false,
  })

  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src ? <img src={src} alt="" /> : user.fullName.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
