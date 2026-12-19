import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { Brand } from './brand';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: <Brand /> },
    githubUrl: 'https://github.com/fexh10/ramis.js',
  };
}
