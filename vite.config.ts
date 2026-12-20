import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves this project below /NEURALVERSE/.
// Keep the normal root path for local development.
const base = process.env.GITHUB_ACTIONS === 'true' ? '/NEURALVERSE/' : '/';

export default defineConfig({
  base,
  plugins: [react()],
  // Do not publish production source maps with the public static artifact.
  build: {
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/]react(?:-dom)?[\\/]/,
              priority: 20,
            },
            {
              name: 'three-vendor',
              test: /node_modules[\\/]three[\\/]/,
              minSize: 20 * 1024,
              maxSize: 420 * 1024,
              priority: 10,
            },
            {
              name: 'icons-vendor',
              test: /node_modules[\\/]lucide-react[\\/]/,
              priority: 5,
            },
          ],
        },
      },
    },
  },
  server: { host: '0.0.0.0' },
});
