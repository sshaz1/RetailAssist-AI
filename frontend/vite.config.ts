import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],

  // Configure Vite's local development server.
  server: {
    port: 5173,

    proxy: {
      // Forward requests beginning with /api to FastAPI.
      // For example:
      // localhost:5173/api/health -> 127.0.0.1:8000/api/health
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true, // changes the forwarded request's Host header to match the backend.
      },
    },
  },
})