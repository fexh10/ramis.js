import { Tabs, TabsList, TabsTrigger, TabsContent } from 'ramisjs';

export default function Example() {
  return (
    <Tabs defaultValue="overview" variant="pills">
      <TabsList aria-label="Example sections">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="details">Details</TabsTrigger>
      </TabsList>
      <TabsContent value="overview"><p style={{ padding: 24, lineHeight: 1.5 }}>Compose your slides with React.</p></TabsContent>
      <TabsContent value="details"><p style={{ padding: 24, lineHeight: 1.5 }}>Keep related content in selectable panels.</p></TabsContent>
    </Tabs>
  );
}
