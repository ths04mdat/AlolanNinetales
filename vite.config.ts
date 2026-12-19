import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { normalizeSiteUrl } from './src/lib/siteUrl';

const resolvedSiteUrl = normalizeSiteUrl(process.env.SITE_URL);

export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'toqger-site-url-meta',
      transformIndexHtml(html) {
        return html.replace(/%SITE_URL%/g, resolvedSiteUrl);
      },
    },
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    exclude: ['**/node_modules/**', '**/dist/**', '**/.worktrees/**', '**/.superpowers/**'],
  },
});
