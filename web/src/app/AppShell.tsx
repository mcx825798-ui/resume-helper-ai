import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { Avatar } from '../components/ui/Avatar'
import { Icon, type IconName } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { useAuth, useUser } from '../lib/auth-context'
import styles from './AppShell.module.css'

interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
  adminOnly?: boolean
}

const NAV: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: 'home', end: true },
  { to: '/app/jobs', label: 'Jobs', icon: 'briefcase' },
  { to: '/app/applications', label: 'Applications', icon: 'clipboard' },
  { to: '/app/resumes', label: 'Résumés', icon: 'file' },
  { to: '/app/analyses', label: 'Analyses', icon: 'sparkles' },
  { to: '/app/account', label: 'Account', icon: 'user' },
  { to: '/app/users', label: 'Users', icon: 'users', adminOnly: true },
]

export function AppShell() {
  const user = useUser()
  const { logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  const items = NAV.filter((item) => !item.adminOnly || user.accountType === 'admin')

  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <Logo size={28} />
        <button
          type="button"
          className={styles.menuButton}
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name="menu" />
        </button>
      </header>

      <aside id="sidebar" className={`${styles.sidebar} ${menuOpen ? styles.open : ''}`}>
        <div className={styles.brand}>
          <Logo />
        </div>

        <nav aria-label="Main">
          <ul className={styles.nav}>
            {items.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive ? styles.active : undefined)}>
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.account}>
          <Avatar user={user} size={40} />
          <div className={styles.who}>
            <strong>{user.fullName}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" className={styles.logout} onClick={logout} aria-label="Sign out">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <main className={styles.main} id="main">
        <Outlet />
      </main>
    </div>
  )
}
