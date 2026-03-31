import { useState } from 'react'

import {
  Card,
  Grid,
  Group,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { ResponsiveSankey } from '@nivo/sankey'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { OverviewResponse } from '../types'
import { formatMetricValue } from '../utils/filters'

type OverviewDashboardScreenProps = {
  overview: OverviewResponse
}

function DualSeriesBarChart({
  title,
  description,
  data,
  showFiltered,
}: {
  title: string
  description: string
  data: { week: string; baseline: number; filtered: number }[]
  showFiltered: boolean
}) {
  return (
    <Card className="panel-card" radius="xl" padding="xl">
      <Stack gap="sm">
        <Text className="section-title">{title}</Text>
        <Text c="dimmed" size="sm">{description}</Text>
        <div className="chart-frame">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="week" angle={-35} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="baseline" fill="#0f766e" name="All students" radius={[6, 6, 0, 0]} />
              {showFiltered ? (
                <Bar dataKey="filtered" fill="#f97316" name="Filtered cohort" radius={[6, 6, 0, 0]} />
              ) : null}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Stack>
    </Card>
  )
}

export function OverviewDashboardScreen({ overview }: OverviewDashboardScreenProps) {
  const [sankeyMode, setSankeyMode] = useState<'baseline' | 'filtered'>(
    overview.has_active_filters ? 'filtered' : 'baseline',
  )

  const sankeyData = overview.sankey[sankeyMode]

  return (
    <Stack gap="xl">
      <SimpleGrid cols={{ base: 1, md: 4 }} spacing="md">
        {overview.summary_cards.map((card) => (
          <Card key={card.label} className="metric-card" radius="xl" padding="lg">
            <Text className="metric-label">{card.label}</Text>
            <Title order={2}>{formatMetricValue(card.value, card.suffix)}</Title>
            <Text c="dimmed" size="sm">Baseline: {formatMetricValue(card.baseline, card.suffix)}</Text>
          </Card>
        ))}
      </SimpleGrid>

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, xl: 6 }}>
          <DualSeriesBarChart
            title="Unique students accessing coursework"
            description="Counts students with at least one LMS click in each week."
            data={overview.access_chart}
            showFiltered={overview.has_active_filters}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, xl: 6 }}>
          <DualSeriesBarChart
            title="Students completing weekly activities"
            description="Counts students earning a non-zero weekly activity mark."
            data={overview.weekly_activity_chart}
            showFiltered={overview.has_active_filters}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12 }}>
          <DualSeriesBarChart
            title="Students completing applied classes"
            description="Counts students marked as complete for the applied class in each teaching week."
            data={overview.applied_class_chart}
            showFiltered={overview.has_active_filters}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12 }}>
          <Card className="panel-card" radius="xl" padding="xl">
            <Stack gap="md">
              <Group justify="space-between">
                <div>
                  <Text className="eyebrow">Progress flow</Text>
                  <Text className="section-title">Assessment pathway Sankey</Text>
                </div>
                <SegmentedControl
                  value={sankeyMode}
                  onChange={(value) => setSankeyMode(value as 'baseline' | 'filtered')}
                  data={[
                    { label: 'All students', value: 'baseline' },
                    { label: 'Filtered cohort', value: 'filtered' },
                  ]}
                />
              </Group>
              <Text c="dimmed" size="sm">
                Banding flows from weekly task completion percentage through the three major assessment items.
              </Text>
              <div className="chart-frame sankey-frame">
                {sankeyData.links.length > 0 ? (
                  <ResponsiveSankey
                    data={sankeyData}
                    margin={{ top: 24, right: 160, bottom: 24, left: 24 }}
                    align="justify"
                    colors={['#0f766e', '#14b8a6', '#f59e0b', '#f97316', '#b45309']}
                    nodeOpacity={1}
                    linkOpacity={0.3}
                    linkBlendMode="multiply"
                    labelPosition="outside"
                    labelOrientation="vertical"
                    nodeThickness={18}
                    nodeSpacing={18}
                  />
                ) : (
                  <Group justify="center" align="center" className="empty-chart">
                    <Text c="dimmed">No students match the current filter, so there is no flow to display.</Text>
                  </Group>
                )}
              </div>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  )
}
