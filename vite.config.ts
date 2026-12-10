import { defineConfig } from 'vite';

// base './' keeps asset URLs relative, so the built site works under any GitHub Pages path.
export default defineConfig({
  base: './',
});
