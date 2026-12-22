// 把 src/ 接成一個可以單獨打開的 index.html（不壓縮，方便之後改）。用法：node build.mjs
import fs from 'node:fs';
const rd = f => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8');
const font = `@font-face{font-family:Huninn;src:url(data:font/woff2;base64,${rd('font.b64')}) format("woff2");font-display:swap}`;
const js = ['strokes', 'art', 'data', 'homophones', 'state', 'audio', 'asr', 'ui', 'game', 'parent'].map(f => rd(f + '.js')).join('\n');
const out = rd('shell.html').replace('/*CSS*/', () => rd('style.css').replace('@FONT@', () => font)).replace('/*JS*/', () => js);
fs.writeFileSync(new URL('./index.html', import.meta.url), out);
console.log('index.html', Math.round(out.length / 1024), 'KB');
