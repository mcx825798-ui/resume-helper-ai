import type { Analysis, AnalysisResult, Application, Job, Resume, User } from '../lib/types'

export const makeUser = (overrides: Partial<User> = {}): User => ({
  _id: 'u1',
  fullName: 'Pat Tester',
  email: 'pat@example.com',
  accountType: 'user',
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
})

export const makeJob = (overrides: Partial<Job> = {}): Job => ({
  _id: 'j1',
  title: 'Frontend Developer',
  company: 'Acme',
  location: 'Sydney',
  url: 'https://acme.example.com/jobs/1',
  description: 'Build React apps',
  createdAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
})

export const makeApplication = (overrides: Partial<Application> = {}): Application => ({
  _id: 'a1',
  company: 'Acme',
  position: 'Frontend Developer',
  status: 'interviewing',
  appliedAt: '2026-12-01T00:00:00.000Z',
  notes: 'Phone screen on Friday',
  ...overrides,
})

export const makeResume = (overrides: Partial<Resume> = {}): Resume => ({
  _id: 'r1',
  fileName: 'cv.pdf',
  fileSize: 2048,
  createdAt: '2026-12-05T00:00:00.000Z',
  ...overrides,
})

export const makeResult = (overrides: Partial<AnalysisResult> = {}): AnalysisResult => ({
  matchScore: 78,
  summary: 'A good fit with a few gaps.',
  matchedKeywords: ['React', 'TypeScript'],
  missingKeywords: ['Kubernetes'],
  strengths: ['Leads teams'],
  gaps: ['No cloud work'],
  suggestedAdditions: ['Have you used Docker?'],
  warnings: [],
  guidelines: [],
  rewrites: [],
  ...overrides,
})

export const makeAnalysis = (overrides: Partial<Analysis> = {}): Analysis => ({
  _id: 'an1',
  resumeName: 'cv.pdf',
  jobTitle: 'Frontend Developer',
  jobCompany: 'Acme',
  status: 'completed',
  matchScore: 78,
  result: makeResult(),
  createdAt: '2026-12-18T00:00:00.000Z',
  ...overrides,
})

export const emptyStats = {
  jobs: 0,
  resumes: 0,
  applications: {
    total: 0,
    byStatus: { applied: 0, interviewing: 0, offer: 0, rejected: 0, withdrawn: 0 },
  },
  analyses: { total: 0, averageScore: null },
}
