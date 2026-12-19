// Shapes returned by the Resume Helper AI API.

export interface User {
  _id: string
  fullName: string
  email: string
  accountType: 'admin' | 'user'
  displayName?: string
  role?: 'Student' | 'Other'
  field?: 'FE' | 'BE'
  goal?: string
  avatar?: string
  createdAt: string
}

export interface Job {
  _id: string
  title: string
  company: string
  location?: string
  url?: string
  description?: string
  createdAt: string
}

export const APPLICATION_STATUSES = [
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export interface Application {
  _id: string
  job?: string
  company: string
  position: string
  status: ApplicationStatus
  appliedAt: string
  notes?: string
}

export interface Resume {
  _id: string
  fileName: string
  fileSize: number
  createdAt: string
}

export type AnalysisStatus = 'pending' | 'completed' | 'failed'

export interface Rewrite {
  section: string
  original: string
  rewritten: string
  reason: string
  guidelineId: string
  verified: boolean
  newNumbers: string[]
  newTerms: string[]
  newClaims: string[]
}

export interface AnalysisResult {
  matchScore: number
  summary: string
  matchedKeywords: string[]
  missingKeywords: string[]
  strengths: string[]
  gaps: string[]
  suggestedAdditions: string[]
  rewrites: Rewrite[]
  warnings: string[]
  guidelines: { id: string; title: string }[]
}

export interface Analysis {
  _id: string
  resumeName: string
  jobTitle: string
  jobCompany: string
  status: AnalysisStatus
  matchScore?: number
  result?: AnalysisResult
  error?: string
  createdAt: string
}

export interface Page<T> {
  items: T[]
  totalItems: number
}

export interface Stats {
  jobs: number
  resumes: number
  applications: { total: number; byStatus: Record<ApplicationStatus, number> }
  analyses: { total: number; averageScore: number | null }
}
