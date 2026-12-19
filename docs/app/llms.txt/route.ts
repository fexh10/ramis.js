import { source } from '@/lib/source';
import { site, siteUrl } from '@/lib/site';

export function GET() {
  const pages = source.getPages().map((page) => `- [${page.data.title}](${siteUrl(page.url)})${page.data.description ? `: ${page.data.description}` : ''}`);
  return new Response(['# Ramis.js', '', '> ' + site.description, '', '## Documentation', '', ...pages, '', '## Resources', '', `- [Full documentation](${siteUrl('/llms-full.txt')})`, `- [GitHub](${site.repository})`].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
