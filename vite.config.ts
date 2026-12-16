import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the app from /<repo-name>/ (case-sensitive); locally it runs from /.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];

export default defineConfig({
  base: process.env.GITHUB_PAGES && repo ? `/${repo}/` : '/',
  plugins: [react()],
  test: { environment: 'node' },
} as any);
