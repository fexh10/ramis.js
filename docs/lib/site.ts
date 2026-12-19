export const site = {
  name: 'Ramis.js',
  description: 'Build interactive presentations with React and TypeScript. Compose JSX slides, interactive components, presenter tools and customizable themes.',
  url: new URL(process.env.SITE_URL || 'https://ramisjs.vercel.app'),
  repository: 'https://github.com/fexh10/ramis.js',
};

export function siteUrl(path: string) {
  return new URL(path, site.url).href;
}

export const indexable = process.env.VERCEL_ENV !== 'preview' && process.env.VERCEL_ENV !== 'development';
