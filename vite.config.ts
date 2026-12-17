import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // "@/components/ui/..." points at src/components/ui (shadcn-style imports)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
