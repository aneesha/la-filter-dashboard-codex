import type {
  EmailSimulationResponse,
  FilterGroup,
  MetadataResponse,
  OverviewResponse,
  StudentsResponse,
} from './types'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new Error(detail || `Request failed for ${path}`)
  }

  return response.json() as Promise<T>
}

export const getMetadata = () => request<MetadataResponse>('/metadata')

export const searchStudents = (filters: FilterGroup) =>
  request<StudentsResponse>('/students/search', {
    method: 'POST',
    body: JSON.stringify({ filters }),
  })

export const getOverview = (filters: FilterGroup) =>
  request<OverviewResponse>('/dashboard/overview', {
    method: 'POST',
    body: JSON.stringify({ filters }),
  })

export const saveOpenAiKey = (apiKey: string) =>
  request<{ status: string }>('/settings/openai-key', {
    method: 'POST',
    body: JSON.stringify({ api_key: apiKey }),
  })

export const generateEmail = (payload: {
  filters: FilterGroup
  description: string
  context_notes?: string
}) =>
  request<{ subject: string; body_html: string }>('/email/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const simulateEmail = (payload: {
  filters: FilterGroup
  subject: string
  body_html: string
  recipient_usernames: string[]
}) =>
  request<EmailSimulationResponse>('/email/simulate', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
