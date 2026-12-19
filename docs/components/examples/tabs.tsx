import { Presentation, Slide, Tabs, TabsList, TabsTrigger, TabsContent, presentationThemes } from 'ramisjs';

export default function Example() {
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={{ height: 'calc(100cqw * 9 / 16 + 88px)', minHeight: 280 }}>
        <Presentation presentationTheme={presentationThemes.midnight}>
          <Slide title="Tabs">
            <div style={{ height: '100%', padding: 100, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 48, lineHeight: 1.4 }}>
              <h2 style={{ fontSize: 88, fontWeight: 700 }}>Explore the project</h2>
              <Tabs defaultValue="overview" variant="pills" style={{ fontSize: 56, '--ramis-tabs-font-size': '56px', '--ramis-tabs-trigger-padding': '20px 36px', '--ramis-tabs-gap': '20px' }}>
                <TabsList aria-label="Example sections">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="details">Details</TabsTrigger>
                </TabsList>
                <TabsContent value="overview">
                  <p style={{ padding: 36, lineHeight: 1.5 }}>Compose your slides with React.</p>
                </TabsContent>
                <TabsContent value="details">
                  <p style={{ padding: 36, lineHeight: 1.5 }}>Keep related content in selectable panels.</p>
                </TabsContent>
              </Tabs>
            </div>
          </Slide>
        </Presentation>
      </div>
    </div>
  );
}
