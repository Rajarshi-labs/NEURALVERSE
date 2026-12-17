import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this project below /NEURALVERSE/.
// Keep the normal root path for local development.
const base = process.env.GITHUB_ACTIONS === 'true' ? '/NEURALVERSE/' : '/';

export default defineConfig({
  base,
  plugins: [react()],
  // Do not publish production source maps with the public static artifact.
  build: { target: 'es2022', sourcemap: false },
  server: { host: '0.0.0.0' },
});
