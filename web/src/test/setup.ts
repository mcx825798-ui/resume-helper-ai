import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import toast from 'react-hot-toast'
import { afterEach, vi } from 'vitest'

// jsdom has no matchMedia, which the toast library asks about.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

afterEach(() => {
  cleanup()
  toast.remove() // toasts live outside React, so clear them between tests
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
