import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  NumberInput,
  Select,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { IconFilterPlus, IconRestore, IconTrash } from '@tabler/icons-react'

import type { FilterCategory, FilterGroup } from '../types'
import { buildFieldOptions, createDefaultRule, findField } from '../utils/filters'

type FilterBuilderProps = {
  categories: FilterCategory[]
  filters: FilterGroup
  matched: number
  total: number
  criteriaSummary: string
  onChange: (next: FilterGroup) => void
}

const noValueOperators = new Set(['is_empty', 'is_not_empty'])
const operatorLabels: Record<string, string> = {
  contains: 'contains',
  not_contains: 'does not contain',
  equals: 'equals',
  not_equals: 'does not equal',
  starts_with: 'starts with',
  ends_with: 'ends with',
  gte: 'at least',
  lte: 'at most',
  gt: 'greater than',
  lt: 'less than',
  between: 'between',
  is_empty: 'is empty',
  is_not_empty: 'is not empty',
}

function operatorLabel(operator: string) {
  return operatorLabels[operator] ?? operator.replaceAll('_', ' ')
}

function defaultOperatorForField(field: FilterCategory['fields'][number] | undefined) {
  if (field?.options && field.operators.includes('equals')) {
    return 'equals'
  }

  return field?.operators[0] ?? 'contains'
}

export function FilterBuilder({
  categories,
  filters,
  matched,
  total,
  criteriaSummary,
  onChange,
}: FilterBuilderProps) {
  const fieldOptions = buildFieldOptions(categories)

  const updateRule = (index: number, updater: (rule: FilterGroup['rules'][number]) => FilterGroup['rules'][number]) => {
    onChange({
      ...filters,
      rules: filters.rules.map((rule, currentIndex) => (currentIndex === index ? updater(rule) : rule)),
    })
  }

  return (
    <Card className="panel-card" radius="xl" padding="xl">
      <Stack gap="lg">
        <Group justify="space-between" align="flex-start">
          <div>
            <Text className="eyebrow">Shared cohort filters</Text>
            <Text className="section-title">Refine the learner cohort once and keep it across both screens.</Text>
          </div>
          <Group gap="sm">
            <Badge color="teal" variant="light">{matched} matched</Badge>
            <Badge color="gray" variant="light">{total} total</Badge>
          </Group>
        </Group>

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          <div>
            <Text fw={600} mb={8}>Match logic</Text>
            <SegmentedControl
              fullWidth
              value={filters.logic}
              onChange={(logic) => onChange({ ...filters, logic: logic as FilterGroup['logic'] })}
              data={[
                { label: 'Match all rules', value: 'and' },
                { label: 'Match any rule', value: 'or' },
              ]}
            />
          </div>
          <div>
            <Text fw={600} mb={8}>Current criteria</Text>
            <Text c="dimmed" size="sm">{criteriaSummary}</Text>
          </div>
        </SimpleGrid>

        <Stack gap="sm">
          {filters.rules.map((rule, index) => {
            const selectedField = findField(categories, rule.field)
            const usesOptions =
              selectedField?.options &&
              (rule.operator === 'equals' || rule.operator === 'not_equals')

            return (
              <Card key={`${rule.field}-${index}`} radius="lg" className="filter-rule-card" padding="md">
                <SimpleGrid cols={{ base: 1, lg: 4 }} spacing="sm" verticalSpacing="sm">
                  <Select
                    searchable
                    label="Field"
                    data={fieldOptions}
                    value={rule.field}
                    onChange={(value) => {
                      if (!value) return
                      const nextField = findField(categories, value)
                      updateRule(index, () => ({
                        field: value,
                        operator: defaultOperatorForField(nextField),
                        value: '',
                        value_to: '',
                      }))
                    }}
                  />
                  <Select
                    label="Operator"
                    data={(selectedField?.operators ?? []).map((operator) => ({
                      value: operator,
                      label: operatorLabel(operator),
                    }))}
                    value={rule.operator}
                    onChange={(value) => {
                      if (!value) return
                      updateRule(index, (current) => ({
                        ...current,
                        operator: value as FilterGroup['rules'][number]['operator'],
                      }))
                    }}
                  />
                  {noValueOperators.has(rule.operator) ? (
                    <Text c="dimmed" size="sm" mt={34}>This operator does not need a value.</Text>
                  ) : selectedField?.type === 'number' ? (
                    <Group grow align="flex-end" gap="xs" wrap="nowrap">
                      <NumberInput
                        label={rule.operator === 'between' ? 'From' : 'Value'}
                        value={rule.value}
                        onChange={(value) => updateRule(index, (current) => ({ ...current, value: value ?? '' }))}
                        min={selectedField.min ?? undefined}
                        max={selectedField.max ?? undefined}
                      />
                      {rule.operator === 'between' ? (
                        <NumberInput
                          label="To"
                          value={rule.value_to}
                          onChange={(value) =>
                            updateRule(index, (current) => ({ ...current, value_to: value ?? '' }))
                          }
                          min={selectedField.min ?? undefined}
                          max={selectedField.max ?? undefined}
                        />
                      ) : null}
                    </Group>
                  ) : usesOptions ? (
                    <Select
                      label="Value"
                      data={selectedField?.options ?? []}
                      value={String(rule.value ?? '')}
                      onChange={(value) => updateRule(index, (current) => ({ ...current, value: value ?? '' }))}
                    />
                  ) : (
                    <TextInput
                      label={rule.operator === 'between' ? 'From' : 'Value'}
                      value={String(rule.value ?? '')}
                      onChange={(event) =>
                        updateRule(index, (current) => ({ ...current, value: event.currentTarget.value }))
                      }
                    />
                  )}
                  <Group justify="flex-end" align="flex-end">
                    <ActionIcon
                      color="red"
                      variant="light"
                      size="lg"
                      aria-label={`Remove rule ${index + 1}`}
                      onClick={() =>
                        onChange({
                          ...filters,
                          rules: filters.rules.filter((_, currentIndex) => currentIndex !== index),
                        })
                      }
                    >
                      <IconTrash size={18} />
                    </ActionIcon>
                  </Group>
                </SimpleGrid>
              </Card>
            )
          })}
        </Stack>

        <Group justify="space-between">
          <Button
            leftSection={<IconFilterPlus size={16} />}
            variant="light"
            onClick={() =>
              onChange({
                ...filters,
                rules: [...filters.rules, createDefaultRule(categories)],
              })
            }
          >
            Add rule
          </Button>
          <Button
            leftSection={<IconRestore size={16} />}
            variant="subtle"
            color="dark"
            onClick={() => onChange({ logic: 'and', rules: [] })}
          >
            Reset filters
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
