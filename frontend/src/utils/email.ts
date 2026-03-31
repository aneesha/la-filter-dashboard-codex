import type { StudentRecord } from '../types'

export function applyPlaceholders(
  html: string,
  student: StudentRecord | undefined,
  criteriaSummary: string,
) {
  const replacements: Record<string, string> = {
    '{{ first_name }}': String(student?.first_name ?? 'Student'),
    '{{ last_name }}': String(student?.last_name ?? ''),
    '{{ full_name }}': String(student?.full_name ?? 'Student'),
    '{{ email }}': String(student?.email ?? ''),
    '{{ degree_program }}': String(student?.degree_program ?? ''),
    '{{ criteria_summary }}': criteriaSummary,
    '{{ weekly_activity_percentage }}': String(student?.weekly_activity_percentage ?? ''),
    '{{ major_assessment_average }}': String(student?.major_assessment_average ?? ''),
    '{{ engagement_index }}': String(student?.engagement_index ?? ''),
  }

  return Object.entries(replacements).reduce(
    (result, [token, replacement]) => result.replaceAll(token, replacement),
    html,
  )
}
