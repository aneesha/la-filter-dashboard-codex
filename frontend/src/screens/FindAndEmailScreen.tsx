import { useEffect, useMemo, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  Grid,
  Group,
  PasswordInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { RichTextEditor } from '@mantine/tiptap'
import { DataTable } from 'mantine-datatable'
import { Placeholder } from '@tiptap/extension-placeholder'
import StarterKit from '@tiptap/starter-kit'
import { useEditor } from '@tiptap/react'
import { IconCheck, IconMail, IconSparkles } from '@tabler/icons-react'

import { generateEmail, saveOpenAiKey, simulateEmail } from '../api'
import type { EmailSimulationResponse, FilterGroup, MetadataResponse, StudentsResponse } from '../types'
import { applyPlaceholders } from '../utils/email'
import { formatMetricValue } from '../utils/filters'

type FindAndEmailScreenProps = {
  metadata: MetadataResponse
  filters: FilterGroup
  studentsPayload: StudentsResponse
}

export function FindAndEmailScreen({
  metadata,
  filters,
  studentsPayload,
}: FindAndEmailScreenProps) {
  const [selectedUsernames, setSelectedUsernames] = useState<string[]>([])
  const [templateId, setTemplateId] = useState<string | null>(metadata.email_templates[0]?.id ?? null)
  const [subject, setSubject] = useState(metadata.email_templates[0]?.subject ?? '')
  const [keyValue, setKeyValue] = useState('')
  const [aiDescription, setAiDescription] = useState(
    'Write a check-in email for this cohort that acknowledges their recent participation pattern and offers next-step support.',
  )
  const [contextNotes, setContextNotes] = useState('')
  const [editorHtml, setEditorHtml] = useState(metadata.email_templates[0]?.body_html ?? '<p></p>')
  const [saveStatus, setSaveStatus] = useState<string | null>(null)
  const [emailStatus, setEmailStatus] = useState<EmailSimulationResponse | null>(null)
  const [working, setWorking] = useState(false)

  const selectedStudents = useMemo(
    () =>
      studentsPayload.students.filter((student) =>
        selectedUsernames.includes(String(student.username)),
      ),
    [selectedUsernames, studentsPayload.students],
  )

  const previewStudent = selectedStudents[0] ?? studentsPayload.students[0]

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Write educator outreach copy here or use one of the templates.',
      }),
    ],
    content: editorHtml,
    onUpdate: ({ editor: activeEditor }) => {
      setEditorHtml(activeEditor.getHTML())
    },
  })

  useEffect(() => {
    setSelectedUsernames((current) =>
      current.filter((username) =>
        studentsPayload.students.some((student) => String(student.username) === username),
      ),
    )
  }, [studentsPayload.students])

  const applyTemplate = (nextTemplateId: string | null) => {
    setTemplateId(nextTemplateId)
    const template = metadata.email_templates.find((item) => item.id === nextTemplateId)
    if (!template) return
    setSubject(template.subject)
    setEditorHtml(template.body_html)
    editor?.commands.setContent(template.body_html)
  }

  const insertPlaceholder = (token: string) => {
    editor?.chain().focus().insertContent(token).run()
  }

  const handleSaveKey = async () => {
    if (!keyValue.trim()) return
    setWorking(true)
    try {
      await saveOpenAiKey(keyValue.trim())
      setSaveStatus('OpenAI API key saved to .env for future drafting requests.')
      setKeyValue('')
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : 'Failed to save API key.')
    } finally {
      setWorking(false)
    }
  }

  const handleGenerate = async () => {
    setWorking(true)
    setEmailStatus(null)
    try {
      const draft = await generateEmail({
        filters,
        description: aiDescription,
        context_notes: contextNotes,
      })
      setSubject(draft.subject)
      setEditorHtml(draft.body_html)
      editor?.commands.setContent(draft.body_html)
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : 'Failed to generate email draft.')
    } finally {
      setWorking(false)
    }
  }

  const handleSimulate = async () => {
    setWorking(true)
    try {
      const result = await simulateEmail({
        filters,
        subject,
        body_html: editorHtml,
        recipient_usernames: selectedUsernames,
      })
      setEmailStatus(result)
    } catch (error) {
      setSaveStatus(error instanceof Error ? error.message : 'Failed to simulate email send.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <Stack gap="xl">
      <SimpleGrid cols={{ base: 1, md: 4 }} spacing="md">
        <Card className="metric-card" radius="xl" padding="lg">
          <Text className="metric-label">Matched cohort</Text>
          <Title order={2}>{studentsPayload.summary.matched_students}</Title>
        </Card>
        <Card className="metric-card" radius="xl" padding="lg">
          <Text className="metric-label">Avg engagement</Text>
          <Title order={2}>{formatMetricValue(studentsPayload.summary.avg_engagement_index, '%')}</Title>
        </Card>
        <Card className="metric-card" radius="xl" padding="lg">
          <Text className="metric-label">Avg major assessment</Text>
          <Title order={2}>
            {studentsPayload.summary.avg_major_assessment_average == null
              ? 'Pending'
              : formatMetricValue(studentsPayload.summary.avg_major_assessment_average, '%')}
          </Title>
        </Card>
        <Card className="metric-card" radius="xl" padding="lg">
          <Text className="metric-label">Needs attention</Text>
          <Title order={2}>{studentsPayload.summary.risk_counts['Needs attention'] ?? 0}</Title>
        </Card>
      </SimpleGrid>

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, xl: 7 }}>
          <Card className="panel-card" radius="xl" padding="xl">
            <Stack gap="md">
              <Group justify="space-between">
                <div>
                  <Text className="eyebrow">Find and Email</Text>
                  <Text className="section-title">Filtered student list</Text>
                </div>
                <Badge color="orange" variant="light">
                  {selectedUsernames.length || studentsPayload.students.length} recipients selected
                </Badge>
              </Group>
              <Text c="dimmed" size="sm">
                Select specific students or leave the selection empty to target the full filtered cohort.
              </Text>
              <DataTable
                withTableBorder={false}
                borderRadius="md"
                striped
                highlightOnHover
                minHeight={420}
                records={studentsPayload.students}
                idAccessor="username"
                selectedRecords={selectedStudents}
                onSelectedRecordsChange={(records) =>
                  setSelectedUsernames(records.map((record) => String(record.username)))
                }
                columns={[
                  { accessor: 'full_name', title: 'Student' },
                  { accessor: 'email', title: 'Email' },
                  { accessor: 'degree_program', title: 'Program' },
                  { accessor: 'risk_level', title: 'Risk' },
                  {
                    accessor: 'weekly_activity_percentage',
                    title: 'Weekly tasks',
                    render: (record) => `${record.weekly_activity_percentage}%`,
                  },
                  {
                    accessor: 'major_assessment_average',
                    title: 'Major avg',
                    render: (record) =>
                      record.major_assessment_average == null ? 'Pending' : `${record.major_assessment_average}%`,
                  },
                ]}
              />
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, xl: 5 }}>
          <Stack gap="md">
            <Card className="panel-card" radius="xl" padding="xl">
              <Stack gap="md">
                <Group justify="space-between">
                  <div>
                    <Text className="eyebrow">Outreach composer</Text>
                    <Text className="section-title">Draft, personalize, and simulate the message.</Text>
                  </div>
                  <IconMail size={20} color="var(--mantine-color-teal-6)" />
                </Group>

                <PasswordInput
                  label="OpenAI API key"
                  description="Save once to enable GenAI email drafting."
                  value={keyValue}
                  onChange={(event) => setKeyValue(event.currentTarget.value)}
                />
                <Button variant="light" onClick={handleSaveKey} loading={working}>
                  Save API key to .env
                </Button>

                <Select
                  label="Template"
                  value={templateId}
                  data={metadata.email_templates.map((template) => ({
                    value: template.id,
                    label: template.name,
                  }))}
                  onChange={applyTemplate}
                />
                <TextInput label="Subject" value={subject} onChange={(event) => setSubject(event.currentTarget.value)} />
                <RichTextEditor editor={editor}>
                  <RichTextEditor.Toolbar sticky stickyOffset={4}>
                    <RichTextEditor.ControlsGroup>
                      <RichTextEditor.Bold />
                      <RichTextEditor.Italic />
                      <RichTextEditor.Underline />
                      <RichTextEditor.BulletList />
                      <RichTextEditor.OrderedList />
                      <RichTextEditor.Link />
                    </RichTextEditor.ControlsGroup>
                  </RichTextEditor.Toolbar>
                  <RichTextEditor.Content className="composer-editor" />
                </RichTextEditor>

                <Group gap="xs">
                  {metadata.placeholders.map((token) => (
                    <Badge
                      key={token}
                      variant="outline"
                      color="dark"
                      className="clickable-badge"
                      onClick={() => insertPlaceholder(token)}
                    >
                      {token}
                    </Badge>
                  ))}
                </Group>

                <Textarea
                  label="Ask GenAI to improve the email"
                  minRows={3}
                  value={aiDescription}
                  onChange={(event) => setAiDescription(event.currentTarget.value)}
                />
                <Textarea
                  label="Optional guidance"
                  minRows={2}
                  value={contextNotes}
                  onChange={(event) => setContextNotes(event.currentTarget.value)}
                />
                <Button leftSection={<IconSparkles size={16} />} onClick={handleGenerate} loading={working}>
                  Generate draft with AI
                </Button>
                <Button leftSection={<IconCheck size={16} />} variant="filled" color="dark" onClick={handleSimulate} loading={working}>
                  Simulate send
                </Button>
              </Stack>
            </Card>

            <Card className="panel-card" radius="xl" padding="xl">
              <Stack gap="sm">
                <Text className="eyebrow">Preview</Text>
                <Text className="section-title">Sample merge for the first selected student</Text>
                <div
                  className="email-preview"
                  dangerouslySetInnerHTML={{
                    __html: applyPlaceholders(
                      editorHtml,
                      previewStudent,
                      studentsPayload.summary.criteria_summary,
                    ),
                  }}
                />
              </Stack>
            </Card>

            {saveStatus ? (
              <Alert color="blue" variant="light">
                {saveStatus}
              </Alert>
            ) : null}

            {emailStatus ? (
              <Alert color="teal" variant="light">
                {emailStatus.message}
              </Alert>
            ) : null}
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  )
}
