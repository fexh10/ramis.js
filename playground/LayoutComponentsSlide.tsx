import { useState } from 'react'
import {
  Box,
  Column,
  DetailPanel,
  Fragment,
  Grid,
  InfoTrigger,
  Row,
  Slide,
  Spacer,
} from '../src'

export function LayoutComponentsSlide() {
  const [equalTracks, setEqualTracks] = useState(true)

  return (
    <Slide
      title="Pilot rollout review"
      padding={80}
      color="#182336"
      background={{ color: '#f5f8fc' }}
      style={{ fontSize: 44 }}
    >
      <Column grow={1} gap={24}>
        <Row id="rollout-header" gap={24} valign="center">
          <strong>Pilot rollout review</strong>
          <Spacer />
          <button type="button" onClick={() => setEqualTracks(!equalTracks)}>
            {equalTracks ? 'Use weighted columns' : 'Use equal columns'}
          </button>
        </Row>
        <Grid
          id="rollout-metrics"
          columns={equalTracks ? 3 : 'minmax(0, 2fr) repeat(2, minmax(0, 1fr))'}
          gap="24px"
        >
          <Box padding={32} background="#d9e7fa" align="left" gap={8}>
            <strong>12 teams</strong>
            <span>Completed onboarding</span>
          </Box>
          <Box padding={32} background="#d9e7fa" align="left" gap={8}>
            <strong>2 days</strong>
            <span>Median setup time</span>
          </Box>
          <Box padding={32} background="#d9e7fa" align="left" gap={8}>
            <strong>0 incidents</strong>
            <span>During the pilot</span>
          </Box>
        </Grid>
        <Spacer size={32} />
        <Fragment>
          <Box padding={32} background="#e6edf6">
            Next step. Open onboarding to five more teams on Monday.
          </Box>
        </Fragment>
        <Spacer />
        <Row id="rollout-footer" valign="center" align="right">
          <InfoTrigger target="pilot-notes">Review pilot notes</InfoTrigger>
        </Row>
      </Column>
      <DetailPanel id="pilot-notes" title="Pilot notes">
        <Column gap={16}>
          <strong>Readiness criteria</strong>
          <Box>Support coverage and the onboarding checklist are in place.</Box>
        </Column>
      </DetailPanel>
    </Slide>
  )
}
