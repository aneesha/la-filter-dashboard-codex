import { MantineProvider } from '@mantine/core'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FilterBuilder } from './FilterBuilder'

afterEach(() => {
  cleanup()
})

describe('FilterBuilder', () => {
  it('adds a new rule when requested', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <MantineProvider>
        <FilterBuilder
          categories={[
            {
              category: 'Student profile',
              fields: [
                {
                  field: 'full_name',
                  label: 'Student name',
                  type: 'string',
                  operators: ['contains', 'equals'],
                },
              ],
            },
          ]}
          filters={{ logic: 'and', rules: [] }}
          matched={30}
          total={30}
          criteriaSummary="All enrolled students"
          onChange={onChange}
        />
      </MantineProvider>,
    )

    await user.click(screen.getAllByRole('button', { name: /add rule/i })[0])

    expect(onChange).toHaveBeenCalledWith({
      logic: 'and',
      rules: [{ field: 'full_name', operator: 'contains', value: '' }],
    })
  })

  it('defaults categorical fields to equals', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(
      <MantineProvider>
        <FilterBuilder
          categories={[
            {
              category: 'Student profile',
              fields: [
                {
                  field: 'risk_level',
                  label: 'Risk level',
                  type: 'string',
                  operators: ['contains', 'equals'],
                  options: ['Monitor', 'Needs attention'],
                },
              ],
            },
          ]}
          filters={{ logic: 'and', rules: [] }}
          matched={30}
          total={30}
          criteriaSummary="All enrolled students"
          onChange={onChange}
        />
      </MantineProvider>,
    )

    await user.click(screen.getAllByRole('button', { name: /add rule/i })[0])

    expect(onChange).toHaveBeenCalledWith({
      logic: 'and',
      rules: [{ field: 'risk_level', operator: 'equals', value: '' }],
    })
  })
})
