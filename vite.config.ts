import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

/** Inlines the single app stylesheet into index.html so first paint does not wait on a CSS request. */
function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let source = String(html.source);
      for (const [name, chunk] of Object.entries(bundle)) {
        if (!name.endsWith('.css') || chunk.type !== 'asset') continue;
        // Asset names only contain letters, digits, "-", "_", "/" and ".".
        const tag = new RegExp(`<link rel="stylesheet"[^>]*href="/${name.replaceAll('.', '\\.')}"[^>]*>`);
        if (!tag.test(source)) continue;
        source = source.replace(tag, () => `<style>${String(chunk.source)}</style>`);
        delete bundle[name];
      }
      html.source = source;
    },
  };
}

const API_PORT = Number(process.env.API_PORT ?? 4511);

export default defineConfig({
  plugins: [react(), inlineCss()],
  server: {
    port: 5173,
    proxy: { '/api': `http://localhost:${API_PORT}` },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      output: {
        // Separate vendor chunks so the browser evaluates them as shorter tasks and caches them across deploys.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'redux', test: /node_modules[\\/](@reduxjs|immer|redux|reselect|react-redux|use-sync-external-store|@standard-schema)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'shared/**/*.test.ts', 'api/**/*.test.ts'],
    css: false,
    testTimeout: 15000,
  },
});
