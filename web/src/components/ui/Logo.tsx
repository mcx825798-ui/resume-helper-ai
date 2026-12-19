import { APP_NAME } from '../../brand'
import styles from './Logo.module.css'

/** A résumé page with a tick: checked and ready. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={styles.mark}>
      <rect width="32" height="32" rx="8" fill="var(--brand)" />
      <path d="M10.5 6h8.2l4.8 4.8V25a1.5 1.5 0 0 1-1.5 1.5h-11.5A1.5 1.5 0 0 1 9 25V7.5A1.5 1.5 0 0 1 10.5 6z" fill="var(--bg)" />
      <path d="M18.5 6v4.8h5" fill="none" stroke="var(--brand)" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12.8 18.4l2.6 2.6 5.1-5.6" fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className={styles.logo}>
      <LogoMark size={size} />
      <span className={styles.word}>{APP_NAME}</span>
    </span>
  )
}
