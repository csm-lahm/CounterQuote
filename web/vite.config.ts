import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],

  build: {
    // `npm run build` writes the finished site straight into the API's wwwroot,
    // so the API serves it. Same origin means no CORS setup at all.
    outDir: '../src/CounterQuote.Api/wwwroot',
    emptyOutDir: true,
  },

  server: {
    // For hot-reload work: run `npm run dev` (port 5173) alongside `dotnet run`
    // (port 5080). Any request starting with /api gets forwarded to the API,
    // so the frontend code can always just call "/api/..." in both setups.
    proxy: {
      '/api': 'http://localhost:5080',
    },
  },
})
