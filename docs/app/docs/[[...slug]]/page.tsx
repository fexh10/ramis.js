import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { notFound } from 'next/navigation';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import { source } from '@/lib/source';
import { getMDXComponents } from '@/mdx-components';

export default async function Page({ params }: PageProps<'/docs/[[...slug]]'>) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const { body: MDX, toc } = await page.data.load();
  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody><MDX components={getMDXComponents()} /></DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({ params }: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const title = page.data.title;
  const description = page.data.description || site.description;
  return {
    title,
    description,
    alternates: { canonical: page.url },
    openGraph: { title: `${title} | ${site.name}`, description, url: page.url, siteName: site.name, type: 'website', images: ['/opengraph-image'] },
    twitter: { card: 'summary_large_image', title: `${title} | ${site.name}`, description, images: ['/opengraph-image'] },
  };
}
