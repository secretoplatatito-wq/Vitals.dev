import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));

function collectDistFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectDistFiles(full, rootDir, out);
    } else if (/\.(js|mjs|css|html|svg|json)$/i.test(entry.name) && entry.name !== 'integrity-manifest.json') {
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

export default defineConfig(() => {
  const rawBase = (process.env.VITE_BASE_PATH || '/').trim();
  const basePath =
    rawBase === '/' || rawBase === './' || !rawBase
      ? rawBase || '/'
      : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
  return {
    base: basePath,
    build: {
      sourcemap: false,
      minify: 'esbuild' as const,
      target: 'es2022',
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(configDir, 'dist');
          const srcAssets = path.resolve(configDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Injects SHA-384 Subresource Integrity hashes into dist/index.html and writes
      // dist/integrity-manifest.json (SHA-256) so any tampered JS/CSS/HTML file fails verification.
      {
        name: 'vital-integrity-sri',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(configDir, 'dist');
          // Never publish internal AI Studio prompt/spec attachments copied from public/assets/aistudio.
          const distAiStudioDir = path.join(distDir, 'assets', 'aistudio');
          if (fs.existsSync(distAiStudioDir)) {
            fs.rmSync(distAiStudioDir, {recursive: true, force: true});
          }
          const indexPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexPath)) return;

          const toDistPath = (rawUrl: string): string | null => {
            if (/^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('//')) return null;
            let clean = rawUrl.split('?')[0].split('#')[0];
            if (basePath !== '/' && basePath !== './' && clean.startsWith(basePath)) {
              clean = clean.slice(basePath.length);
            }
            clean = clean.replace(/^\.?\//, '');
            let resolved = path.resolve(distDir, clean);
            if (!resolved.startsWith(distDir + path.sep) || !fs.existsSync(resolved)) {
              const assetIdx = clean.indexOf('assets/');
              if (assetIdx !== -1) {
                resolved = path.resolve(distDir, clean.slice(assetIdx));
              }
            }
            if (!resolved.startsWith(distDir + path.sep) || !fs.existsSync(resolved)) return null;
            return resolved;
          };

          const sriFor = (filePath: string): string => {
            const buf = fs.readFileSync(filePath);
            return `sha384-${crypto.createHash('sha384').update(buf).digest('base64')}`;
          };

          let html = fs.readFileSync(indexPath, 'utf8');
          html = html.replace(
            /<script\b([^>]*?)\bsrc="([^"]+)"([^>]*)>/gi,
            (match, pre, src, post) => {
              if (/integrity=/i.test(match)) return match;
              const target = toDistPath(src);
              if (!target) return match;
              const cross = /crossorigin/i.test(match) ? '' : ' crossorigin="anonymous"';
              return `<script${pre}src="${src}"${post} integrity="${sriFor(target)}"${cross}>`;
            },
          );
          html = html.replace(
            /<link\b([^>]*?)\bhref="([^"]+\.css)"([^>]*)>/gi,
            (match, pre, href, post) => {
              if (/integrity=/i.test(match)) return match;
              const target = toDistPath(href);
              if (!target) return match;
              const cross = /crossorigin/i.test(match) ? '' : ' crossorigin="anonymous"';
              return `<link${pre}href="${href}"${post} integrity="${sriFor(target)}"${cross}>`;
            },
          );
          fs.writeFileSync(indexPath, html, 'utf8');

          const files: Record<string, string> = {};
          for (const rel of collectDistFiles(distDir, distDir).sort()) {
            const buf = fs.readFileSync(path.join(distDir, rel));
            files[rel] = crypto.createHash('sha256').update(buf).digest('hex');
          }
          fs.writeFileSync(
            path.join(distDir, 'integrity-manifest.json'),
            JSON.stringify(
              {
                name: 'vital.dev',
                copyright: '© vital.dev — Yuan. All rights reserved.',
                algorithm: 'SHA-256',
                sriAlgorithm: 'SHA-384',
                generatedAt: new Date().toISOString(),
                files,
              },
              null,
              2,
            ),
            'utf8',
          );
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(configDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
