import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base` matches the GitHub Pages project path: https://priyanayak1.github.io/geo-quest/
export default defineConfig({
  base: '/geo-quest/',
  plugins: [react()],
});
