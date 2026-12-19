import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '../components/ui/Logo'
import styles from './AuthLayout.module.css'

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className={styles.page}>
      <Link to="/" className={styles.logo} aria-label="Home">
        <Logo />
      </Link>
      <main className={styles.card}>
        <h1>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {children}
      </main>
      {footer && <p className={styles.footer}>{footer}</p>}
    </div>
  )
}
