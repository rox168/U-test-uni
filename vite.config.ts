
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Cargar variables de entorno si existen (.env)
  // Fix: Cast process to any to avoid "cwd does not exist on type Process" error
  const env = loadEnv(mode, (process as any).cwd(), '');

  return {
    plugins: [react()],
    base: './', // CRUCIAL: Permite que la app funcione con protocolo file:// en APK
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      emptyOutDir: true,
      sourcemap: false, // Desactiva sourcemaps para reducir tamaño
    },
    define: {
      // Evita el crash "process is not defined" en navegadores móviles
      'process.env': JSON.stringify({
        API_KEY: env.API_KEY || '' 
      })
    },
    server: {
      host: true
    }
  };
});
