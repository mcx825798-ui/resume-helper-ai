import { useEffect, useState } from 'react'
import styles from './SearchInput.module.css'

interface Props {
  label: string
  placeholder: string
  /** Called after the person stops typing. */
  onSearch: (keyword: string) => void
  delay?: number
}

export function SearchInput({ label, placeholder, onSearch, delay = 400 }: Props) {
  const [value, setValue] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => onSearch(value.trim()), delay)
    return () => clearTimeout(timer)
    // onSearch is expected to be stable (a state setter).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay])

  return (
    <div className={styles.search}>
      <label className="visually-hidden" htmlFor="search-input">
        {label}
      </label>
      <input
        id="search-input"
        type="search"
        className={styles.input}
        placeholder={placeholder}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </div>
  )
}
