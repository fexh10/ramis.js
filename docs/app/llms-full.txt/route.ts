import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { source } from '@/lib/source';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export async function GET() {
  const pages = await Promise.all(source.getPages().map(async (page) => {
    const raw = await readFile(join(process.cwd(), 'content/docs', page.slugs.length ? page.slugs.join('/') + '.mdx' : 'index.mdx'), 'utf8');
    return `# ${page.data.title}\n\nSource: ${siteUrl(page.url)}\n\n${raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')}`;
  }));
  return new Response(pages.join('\n\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
