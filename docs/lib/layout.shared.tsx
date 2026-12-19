import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { Brand } from './brand';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: <Brand /> },
    links: [
      {
        text: 'GitHub',
        url: 'https://github.com/fexh10/ramis.js',
        external: true,
      },
    ],
  };
}
