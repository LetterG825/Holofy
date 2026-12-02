import { resolve } from 'node:path';
import { build as esbuild } from 'esbuild';
import { defineConfig } from 'vite';

const VIRTUAL_RUNTIME_ID = 'virtual:holofy-standalone-runtime';
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_RUNTIME_ID;

function holofyOfflineRuntimePlugin() {
  const runtimeEntry = resolve(process.cwd(), 'src/export/standalone-runtime.js');
  let cachedCode = null;
  return {
    name: 'holofy-offline-standalone-runtime',
    resolveId(id) {
      if (id === VIRTUAL_RUNTIME_ID) return RESOLVED_VIRTUAL_ID;
      return null;
    },
    handleHotUpdate({ file, server }) {
      if (resolve(file) === runtimeEntry) {
        cachedCode = null;
        const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
      }
    },
    async load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return null;
      if (!cachedCode) {
        const result = await esbuild({
          entryPoints: [runtimeEntry],
          bundle: true,
          minify: true,
          treeShaking: true,
          format: 'iife',
          globalName: '__Holofy3D',
          target: ['es2020'],
          write: false
        });
        cachedCode = result.outputFiles[0].text;
      }
      return `export default ${JSON.stringify(cachedCode)};`;
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [holofyOfflineRuntimePlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three']
        }
      }
    }
  }
});
