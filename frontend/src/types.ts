export type FilterOperator =
  | 'contains'
  | 'not_contains'
  | 'equals'
  | 'not_equals'
  | 'starts_with'
  | 'ends_with'
  | 'gte'
  | 'lte'
  | 'gt'
  | 'lt'
  | 'between'
  | 'is_empty'
  | 'is_not_empty'

export type FilterRule = {
  field: string
  operator: FilterOperator
  value?: string | number
  value_to?: string | number
}

export type FilterGroup = {
  logic: 'and' | 'or'
  rules: FilterRule[]
}

export type FilterField = {
  field: string
  label: string
  type: 'string' | 'number'
  operators: FilterOperator[]
  options?: string[]
  min?: number | null
  max?: number | null
  suffix?: string
}

export type FilterCategory = {
  category: string
  fields: FilterField[]
}

export type StudentRecord = Record<string, string | number | null>

export type MetadataResponse = {
  course: {
    course_name: string
    course_code: string
    start_date: string
    end_date: string
    num_weeks: number
  }
  merged_dataset_path: string
  filter_categories: FilterCategory[]
  email_templates: {
    id: string
    name: string
    subject: string
    body_html: string
  }[]
  placeholders: string[]
  cohort_summary: {
    students: number
    degree_programs: Record<string, number>
    risk_levels: Record<string, number>
  }
}

export type StudentsResponse = {
  students: StudentRecord[]
  summary: {
    matched_students: number
    avg_engagement_index: number
    avg_major_assessment_average: number | null
    risk_counts: Record<string, number>
    degree_programs: { label: string; value: number }[]
    criteria_summary: string
  }
  total_students: number
}

export type OverviewResponse = {
  has_active_filters: boolean
  criteria_summary: string
  summary_cards: {
    label: string
    value: number
    baseline: number
    suffix?: string
  }[]
  access_chart: { week: string; baseline: number; filtered: number }[]
  weekly_activity_chart: { week: string; baseline: number; filtered: number }[]
  applied_class_chart: { week: string; baseline: number; filtered: number }[]
  sankey: {
    baseline: {
      nodes: { id: string; stage: string; band: string }[]
      links: { source: string; target: string; value: number }[]
    }
    filtered: {
      nodes: { id: string; stage: string; band: string }[]
      links: { source: string; target: string; value: number }[]
    }
  }
}

export type EmailSimulationResponse = {
  status: string
  message: string
  subject: string
  recipient_count: number
  recipients: { username: string; email: string; name: string }[]
}
