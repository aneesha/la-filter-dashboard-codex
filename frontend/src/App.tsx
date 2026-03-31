import { useDeferredValue, useEffect, useMemo, useState } from 'react'

import {
  AppShell,
  Badge,
  Container,
  Group,
  Loader,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'

import { getMetadata, getOverview, searchStudents } from './api'
import { FilterBuilder } from './components/FilterBuilder'
import { FindAndEmailScreen } from './screens/FindAndEmailScreen'
import { OverviewDashboardScreen } from './screens/OverviewDashboardScreen'
import type { FilterGroup, MetadataResponse, OverviewResponse, StudentsResponse } from './types'

const FILTER_STORAGE_KEY = 'la-filter-dashboard-filters'

function loadStoredFilters(): FilterGroup {
  const raw = localStorage.getItem(FILTER_STORAGE_KEY)
  if (!raw) {
    return { logic: 'and', rules: [] }
  }

  try {
    return JSON.parse(raw) as FilterGroup
  } catch {
    return { logic: 'and', rules: [] }
  }
}

export default function App() {
  const [screen, setScreen] = useState<'find-email' | 'overview'>('find-email')
  const [filters, setFilters] = useState<FilterGroup>(loadStoredFilters)
  const deferredFilters = useDeferredValue(filters)
  const [metadata, setMetadata] = useState<MetadataResponse | null>(null)
  const [studentsPayload, setStudentsPayload] = useState<StudentsResponse | null>(null)
  const [overview, setOverview] = useState<OverviewResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters))
  }, [filters])

  useEffect(() => {
    let active = true
    getMetadata()
      .then((response) => {
        if (!active) return
        setMetadata(response)
      })
      .catch((responseError: Error) => {
        if (!active) return
        setError(responseError.message)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!metadata) return
    let active = true
    Promise.all([searchStudents(deferredFilters), getOverview(deferredFilters)])
      .then(([studentsResponse, overviewResponse]) => {
        if (!active) return
        setStudentsPayload(studentsResponse)
        setOverview(overviewResponse)
        setError(null)
      })
      .catch((responseError: Error) => {
        if (!active) return
        setError(responseError.message)
      })

    return () => {
      active = false
    }
  }, [metadata, deferredFilters])

  const headerBadges = useMemo(() => {
    if (!metadata) return []
    return [
      metadata.course.course_code,
      `${metadata.course.num_weeks} teaching weeks`,
      `${metadata.cohort_summary.students} enrolled students`,
    ]
  }, [metadata])

  if (error) {
    return (
      <Container py="xl">
        <Title order={2}>Dashboard unavailable</Title>
        <Text c="dimmed">{error}</Text>
      </Container>
    )
  }

  if (!metadata || !studentsPayload || !overview) {
    return (
      <Group justify="center" align="center" mih="100vh">
        <Loader color="teal" size="lg" />
      </Group>
    )
  }

  return (
    <AppShell padding="lg" header={{ height: 0 }}>
      <AppShell.Main>
        <div className="app-shell">
          <Container size="xl" py="xl">
            <Stack gap="xl">
              <div className="hero-panel">
                <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
                  <Stack gap="md">
                    <Text className="eyebrow">Learning Analytics Dashboard</Text>
                    <Title order={1} className="hero-title">
                      Actionable insights for {metadata.course.course_name}
                    </Title>
                    <Text className="hero-copy">
                      Use one cohort filter across outreach and visual analytics, then move directly from pattern detection to tailored student communication.
                    </Text>
                    <Group gap="sm">
                      {headerBadges.map((badge) => (
                        <Badge key={badge} variant="white" color="dark" size="lg">
                          {badge}
                        </Badge>
                      ))}
                    </Group>
                  </Stack>
                  <Stack gap="sm" justify="space-between">
                    <div className="hero-note">
                      <Text fw={700}>Merged analytics dataset</Text>
                      <Text c="dimmed" size="sm">{metadata.merged_dataset_path}</Text>
                    </div>
                    <div className="hero-note">
                      <Text fw={700}>Current cohort summary</Text>
                      <Text c="dimmed" size="sm">{studentsPayload.summary.criteria_summary}</Text>
                    </div>
                    <SegmentedControl
                      size="md"
                      fullWidth
                      value={screen}
                      onChange={(value) => setScreen(value as 'find-email' | 'overview')}
                      data={[
                        { label: 'Find and Email', value: 'find-email' },
                        { label: 'Overview Dashboard', value: 'overview' },
                      ]}
                    />
                  </Stack>
                </SimpleGrid>
              </div>

              <FilterBuilder
                categories={metadata.filter_categories}
                filters={filters}
                matched={studentsPayload.summary.matched_students}
                total={studentsPayload.total_students}
                criteriaSummary={studentsPayload.summary.criteria_summary}
                onChange={setFilters}
              />

              {screen === 'find-email' ? (
                <FindAndEmailScreen
                  metadata={metadata}
                  filters={filters}
                  studentsPayload={studentsPayload}
                />
              ) : (
                <OverviewDashboardScreen overview={overview} />
              )}
            </Stack>
          </Container>
        </div>
      </AppShell.Main>
    </AppShell>
  )
}
