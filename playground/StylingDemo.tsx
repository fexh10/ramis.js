import {
  Box,
  Column,
  DetailPanel,
  Fragment,
  Grid,
  InfoTrigger,
  Presentation,
  Row,
  Slide,
  Spacer,
} from '../src'
import type { PresentationTypography, SlideDefaults } from '../src'

const slideDefaults: SlideDefaults = {
  align: 'stretch',
  valign: 'center',
  padding: 88,
  gap: 32,
  background: { color: '#f5f8fc' },
}

const typography: PresentationTypography = {
  fontFamily: 'system-ui, sans-serif',
  fontSize: 44,
  fontWeight: 400,
  lineHeight: 1.35,
  color: '#182336',
  h1: { fontSize: 112, fontWeight: 750, lineHeight: 1.04, margin: 0 },
  h2: { fontSize: 76, fontWeight: 700, lineHeight: 1.1, margin: 0 },
  h3: { fontSize: 46, fontWeight: 650, margin: 0 },
  p: { fontSize: 40, margin: 0 },
  ul: { margin: 0, padding: '0 0 0 1.25em' },
  li: { margin: '0.3em 0' },
}

export function StylingDemo() {
  return (
    <Presentation
      fullPage
      slideDefaults={slideDefaults}
      typography={typography}
      slideNumber="c/t"
      progress
    >
      <Slide title="Service readiness review" id="readiness-overview">
        <Column gap={36} maxWidth={1320}>
          <p>Operations review · June rollout</p>
          <h1>Service readiness review</h1>
          <p>
            What the pilot established and how we’ll open access to the next
            five teams.
          </p>
        </Column>
      </Slide>
      <Slide
        title="Pilot results"
        id="readiness-results"
        valign="top"
        padding={72}
      >
        <Column gap={40} grow={1}>
          <h2>Pilot results</h2>
          <Grid columns={2} gap={24}>
            <Box padding={36} gap={16} background="#d9e7fa">
              <h3>12 teams onboarded</h3>
              <p>Median setup took two days.</p>
            </Box>
            <Box padding={36} gap={16} background="#e6edf6">
              <h3>Zero critical incidents</h3>
              <p>All support requests met the response target.</p>
            </Box>
          </Grid>
          <Fragment as="p">Advance access in batches of five teams.</Fragment>
          <Spacer />
          <Row align="right">
            <InfoTrigger target="pilot-checklist">
              Open rollout checklist
            </InfoTrigger>
          </Row>
        </Column>
        <DetailPanel id="pilot-checklist" title="Rollout checklist">
          <Column gap={12}>
            <p>
              Confirm support coverage and publish the onboarding checklist
              before sending invitations.
            </p>
          </Column>
        </DetailPanel>
      </Slide>
      <Slide
        title="Next steps"
        id="readiness-next"
        background={{ color: '#182d42' }}
        typography={{ color: '#f3f7fc', h2: { color: '#aadcf1' } }}
      >
        <h2>Next steps</h2>
        <ul>
          <li>Invite five teams on Monday.</li>
          <li>Review onboarding time on Wednesday.</li>
          <li>Decide whether to expand access on Friday.</li>
        </ul>
        <Row align="right">
          <Box padding="0.25em 0.6em" background="#f5f8fc">
            <a href="?">Main playground</a>
          </Box>
        </Row>
      </Slide>
    </Presentation>
  )
}
