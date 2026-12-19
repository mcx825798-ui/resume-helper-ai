import { Link } from 'react-router'
import { APP_NAME } from '../brand'
import { ButtonLink } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { Logo } from '../components/ui/Logo'
import { useAuth } from '../lib/auth-context'
import styles from './Landing.module.css'

const YEAR = new Date().getFullYear()

const FEATURES = [
  {
    icon: 'clipboard' as const,
    title: 'Every application in one place',
    body: 'Save the jobs you are interested in, log where you have applied, and see at a glance what is waiting on you.',
  },
  {
    icon: 'sparkles' as const,
    title: 'A résumé check that shows its sources',
    body: 'Each analysis is grounded in a résumé-writing guide, and every suggested rewrite says which advice it follows.',
  },
  {
    icon: 'shield' as const,
    title: 'Honest by design',
    body: 'Rewrites are checked against your résumé. Invented numbers, tools or promotions are flagged before you can copy them.',
  },
]

const STEPS = [
  ['Upload your résumé', 'Add a text-based PDF. It stays private to your account.'],
  ['Save a job', 'Paste the title, company and the description from the posting.'],
  ['Review the analysis', 'See your fit, the gaps, and rewrites you can copy, with anything doubtful marked.'],
]

export function Landing() {
  const { state } = useAuth()
  const signedIn = state.status === 'authenticated'

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link to="/" aria-label={`${APP_NAME} home`}>
          <Logo />
        </Link>
        <nav aria-label="Main" className={styles.navLinks}>
          <a href="#how-it-works">How it works</a>
          <a href="#privacy">Privacy</a>
          {signedIn ? (
            <ButtonLink to="/app" size="sm">
              Open the app
            </ButtonLink>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <ButtonLink to="/register" size="sm">
                Get started
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>Job search, organised</p>
            <h1>Know exactly how your résumé fits each job.</h1>
            <p className={styles.lead}>
              {APP_NAME} keeps your jobs and applications together, and compares your résumé with any role: what
              matches, what is missing, and how to say it better. Nothing is made up.
            </p>
            <div className={styles.cta}>
              <ButtonLink to={signedIn ? '/app' : '/register'}>{signedIn ? 'Open the app' : 'Create an account'}</ButtonLink>
              {!signedIn && (
                <ButtonLink to="/login" variant="secondary">
                  Sign in
                </ButtonLink>
              )}
            </div>
          </div>

          <figure className={styles.preview} aria-label="Example analysis">
            <figcaption>Example analysis</figcaption>
            <div className={styles.previewTop}>
              <div className={styles.score} aria-label="Match score 78 out of 100">
                <strong>78</strong>
                <span>/ 100</span>
              </div>
              <div>
                <p className={styles.previewTitle}>Senior Frontend Developer</p>
                <p className={styles.previewMeta}>Fits well, with two gaps to close</p>
              </div>
            </div>
            <div className={styles.chips}>
              <span className={styles.matched}>React</span>
              <span className={styles.matched}>TypeScript</span>
              <span className={styles.missing}>GraphQL</span>
            </div>
            <div className={styles.rewrite}>
              <p className={styles.before}>Worked on the checkout page</p>
              <p className={styles.after}>Rebuilt the checkout page in React, cutting abandoned carts</p>
              <p className={styles.flag}>
                <Icon name="shield" size={14} /> Numbers and tools not in your résumé are flagged
              </p>
            </div>
          </figure>
        </section>

        <section className={styles.section} aria-labelledby="features-title">
          <h2 id="features-title" className="visually-hidden">
            Features
          </h2>
          <ul className={styles.features}>
            {FEATURES.map((feature) => (
              <li key={feature.title}>
                <span className={styles.featureIcon}>
                  <Icon name={feature.icon} size={22} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="how-it-works" className={styles.section}>
          <h2>How it works</h2>
          <ol className={styles.steps}>
            {STEPS.map(([title, body], index) => (
              <li key={title}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="privacy" className={`${styles.section} ${styles.privacy}`}>
          <h2>Your résumé stays yours</h2>
          <p>
            The text of a résumé and a job is sent to an AI service only when you ask for an analysis, with storage
            turned off at the provider. Deleting a résumé deletes every analysis made from it. Always check
            suggestions before you use them: they are drafts, not facts.
          </p>
        </section>
      </main>

      <footer className={styles.footer}>
        <Logo size={24} />
        <p>
          © {YEAR} {APP_NAME}. A portfolio project.
        </p>
      </footer>
    </div>
  )
}
