import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Har bir build'ning o'z versiyasi: ilova yangi versiyani o'zi aniqlab, yangilanadi.
const BUILD = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    {
      name: 'voila-version',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) });
      },
    },
    {
      // Birinchi ekranga kerak til fayli va shrift HTML'ning o'zidan yuklana boshlaydi; nomlari faqat build'da ma'lum (index.html dagi FIRST)
      name: 'gotopic-first-files',
      transformIndexHtml: {
        order: 'post' as const,
        handler(html: string, ctx: { bundle?: Record<string, { type: string; fileName: string; facadeModuleId?: string | null }> }) {
          const lang: Record<string, string> = {};
          const font: Record<string, string> = {};
          for (const f of Object.values(ctx.bundle ?? {})) {
            const l = /locales\/(\w+)\.json$/.exec(f.facadeModuleId ?? '');
            const w = /onest-(latin|cyrillic)-wght-normal-[\w-]+\.woff2$/.exec(f.fileName);
            if (l) lang[l[1]] = `./${f.fileName}`;
            if (w) font[w[1]] = `./${f.fileName}`;
          }
          // Uslub fayli kirish sahnasidan (#boot) KEYIN turadi: tomchi uni kutmaydi va darhol tushadi, ilova esa uslub kelgach chiziladi
          const css = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g) ?? [];
          const late = css.reduce((h, l) => h.replace(l, ''), html).replace('<!--USLUB-->', () => css.map((l) => l.trim()).join(''));
          return late.replace('/*FIRST*/ {}', () => JSON.stringify({ lang, font }));
        },
      },
    },
  ],
  server: { proxy: { '/api': 'http://localhost:8787' } },
  test: { environment: 'node', exclude: ['**/node_modules/**', 'legacy/**', 'tools/**', 'videos/**'] },
} as any);
