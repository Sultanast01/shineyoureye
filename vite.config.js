import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// While developing, React runs on Vite (port 5173) and the API on Express (port 3001).
// The proxy forwards /api calls to Express, so the browser only talks to one address.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
