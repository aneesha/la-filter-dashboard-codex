import { describe, expect, it } from 'vitest'

import { applyPlaceholders } from './email'

describe('applyPlaceholders', () => {
  it('replaces known student and criteria tokens', () => {
    const result = applyPlaceholders(
      '<p>Hi {{ first_name }} from {{ degree_program }}. {{ criteria_summary }}</p>',
      {
        first_name: 'Danielle',
        degree_program: 'Bachelor of Computer Science',
      },
      'weekly_activity_percentage lte 40',
    )

    expect(result).toContain('Danielle')
    expect(result).toContain('Bachelor of Computer Science')
    expect(result).toContain('weekly_activity_percentage lte 40')
  })
})
