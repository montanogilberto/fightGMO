import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const server = process.env.GAME_SERVER ?? 'http://localhost:2577';

// In dev, Vite serves the page and forwards the game traffic, so the browser always sees one origin
// (same as production, where the game server also serves the built client).
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5184,
    strictPort: true,
    // `npm run play`: saving a file reloads the code, and that starts the fight over.
    ...(process.env.PLAY && { hmr: false }),
    proxy: {
      '/api': server,
      '/matchmake': server,
      // Room sockets: /<processId>/<roomId>
      '^/[\\w-]{9}/[\\w-]{9}(\\?.*)?$': { target: server, ws: true },
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
