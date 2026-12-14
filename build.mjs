// Builds two outputs from src/:
//   www/index.html  – Android app (everything inlined, works offline)
//   dist/artifact.html – web version for claude.ai (jsPDF from CDN)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const body = readFileSync('src/body.html', 'utf8');
const app = readFileSync('src/engine.js', 'utf8') + '\n' + readFileSync('src/app.js', 'utf8');
const jspdf = readFileSync('node_modules/jspdf/dist/jspdf.umd.min.js', 'utf8');
const nat = await build({ entryPoints: ['src/native.js'], bundle: true, minify: true, format: 'iife', target: 'es2019', write: false });
const native = nat.outputFiles[0].text;
const safe = s => s.replace(/<\/script/gi, '<\\/script');

mkdirSync('www', { recursive: true });
writeFileSync('www/index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0a6a6e">
<style>:root{padding-top:env(safe-area-inset-top,0px)}</style>
</head><body>
${body}
<script>${safe(jspdf)}</script>
<script>${safe(native)}</script>
<script>${safe(app)}</script>
</body></html>
`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/artifact.html', `${body}
<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>
<script>${safe(app)}</script>
`);
console.log('Built www/index.html and dist/artifact.html');
