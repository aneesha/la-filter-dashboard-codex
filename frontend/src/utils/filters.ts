import type { FilterCategory, FilterField } from '../types'

export function buildFieldOptions(categories: FilterCategory[]) {
  return categories.flatMap((category) =>
    category.fields.map((field) => ({
      value: field.field,
      label: `${category.category} · ${field.label}`,
    })),
  )
}

export function findField(categories: FilterCategory[], fieldName: string): FilterField | undefined {
  return categories.flatMap((category) => category.fields).find((field) => field.field === fieldName)
}

export function createDefaultRule(categories: FilterCategory[]) {
  const field = categories[0]?.fields[0]
  const defaultOperator =
    field?.options && field.operators.includes('equals')
      ? 'equals'
      : (field?.operators[0] ?? 'contains')
  return {
    field: field?.field ?? 'full_name',
    operator: defaultOperator,
    value: '',
  }
}

export function formatMetricValue(value: number, suffix?: string) {
  return `${value}${suffix ?? ''}`
}
