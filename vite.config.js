import { defineConfig } from 'vite';

// `base` matches the GitHub Pages project path: https://priyanayak1.github.io/geo-quest/
export default defineConfig({
  base: '/geo-quest/',
  test: {
    include: ['tests/**/*.test.js'],
  },
});
