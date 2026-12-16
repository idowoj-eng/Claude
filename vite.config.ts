import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the app from /<repo>/ ; locally it runs from /.
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/claude/' : '/',
  plugins: [react()],
  test: { environment: 'node' },
} as any);
