import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { brandUrl } from '../src/constants/brand';

const read = (url: string) => readFileSync('public' + url.split('?')[0]);
const manifest = JSON.parse(read('/manifest.webmanifest').toString());

function png(url: string, width: number, height = width) {
  const data = read(url);
  assert.equal(data.toString('ascii', 1, 4), 'PNG');
  assert.equal(data.readUInt32BE(16), width, url);
  assert.equal(data.readUInt32BE(20), height, url);
  return data;
}

test('assinaturas e símbolos usam transparência e curvas vetoriais independentes', () => {
  for (const type of ['full', 'symbol'] as const) {
    for (const color of ['blue', 'white'] as const) {
      const width = color === 'blue' ? 461 : 460;
      assert.equal(png(brandUrl(type, color), width, type === 'full' ? width : 246)[25], 6);
      const svg = read(brandUrl(type, color, 'svg')).toString();
      assert.match(svg, /<path/);
      assert.doesNotMatch(svg, /<image|base64/i);
    }
  }
});

test('manifesto preserva a instalação e declara ícones com medidas reais', () => {
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#082E72');
  assert.equal(manifest.background_color, manifest.theme_color);
  const purposes = new Set();
  for (const icon of manifest.icons) {
    const size = parseInt(icon.sizes, 10);
    png(icon.src, size);
    assert.equal(icon.sizes, size + 'x' + size);
    purposes.add(icon.purpose);
  }
  assert.deepEqual(purposes, new Set(['any', 'maskable', 'monochrome']));
});

test('favicons, ícone Apple e compartilhamento usam as dimensões publicadas', () => {
  const ico = read('/favicon.ico');
  assert.deepEqual(ico, read('/brand/icons/favicon.ico'));
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  [16, 32, 48].forEach((size, i) => {
    assert.equal(ico[6 + i * 16], size);
    assert.equal(ico[7 + i * 16], size);
    png('/brand/icons/favicon-' + size + 'x' + size + '.png', size);
  });
  png('/brand/icons/apple-touch-icon.png', 180);
  png('/brand/social/og-image.png', 1200, 630);
});

test('a abertura usa a assinatura branca e as referências HTML apontam para arquivos existentes', () => {
  const home = readFileSync('index.html', 'utf8');
  assert.ok(home.includes(brandUrl('full', 'white')));
  for (const html of [home, ...['404', 'termos-de-servico', 'politica-de-privacidade'].map(page => read('/' + page + '.html').toString())]) {
    for (const [url] of html.matchAll(/\/brand\/[^"\s]+/g)) assert.ok(read(url).length);
    assert.match(html, /apple-touch-icon/);
    assert.match(html, /og:image/);
    assert.match(html, /twitter:image/);
  }
});
