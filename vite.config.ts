import { defineConfig } from 'vite';

// Legal comment added after minification so it is never stripped. Using
// postBanner keeps the content hash in each chunk's filename accurate.
const banner =
  '/*! Hotel Tower 3D. MIT (c) 2026 Daniel Endara. Bundles Three.js (MIT). See LICENSE.txt and THREE-LICENSE.txt. */';

export default defineConfig({
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }],
        },
        postBanner: banner,
      },
    },
  },
});
