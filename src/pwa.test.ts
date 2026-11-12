/// <reference types="node" />
// Guards the PWA files: the manifest stays installable, and the service worker never touches
// Supabase traffic (data, auth, files) or non-GET requests, so nothing financial is cached offline.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const pub = join(process.cwd(), 'public');

describe('web app manifest', () => {
  const m = JSON.parse(readFileSync(join(pub, 'manifest.webmanifest'), 'utf8')) as {
    name: string;
    start_url: string;
    display: string;
    icons: Array<{ src: string; sizes: string; purpose: string }>;
  };

  it('has the fields browsers need to offer "Install"', () => {
    expect(m.name).toBeTruthy();
    expect(m.start_url).toBe('/');
    expect(m.display).toBe('standalone');
    expect(m.icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(m.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  });

  it('points only at icons that exist', () => {
    for (const i of m.icons) expect(existsSync(join(pub, i.src))).toBe(true);
  });
});

describe('hosting headers (Cloudflare Pages _headers)', () => {
  const h = readFileSync(join(pub, '_headers'), 'utf8');

  it.each([
    "Content-Security-Policy: frame-ancestors 'none'",
    'X-Frame-Options: DENY',
    'X-Content-Type-Options: nosniff',
    'Strict-Transport-Security: max-age=63072000',
    'Referrer-Policy: strict-origin-when-cross-origin',
  ])('sends %s on every page', (line) => {
    const global = h.split(/\n(?=\/)/).find((block) => block.startsWith('/*'));
    expect(global).toContain(line);
  });

  it('never caches the service worker or the page shell', () => {
    expect(h).toMatch(/\/sw\.js\n\s+Cache-Control: no-cache/);
    expect(h).toMatch(/\/index\.html\n\s+Cache-Control: no-cache/);
  });
});

describe('service worker', () => {
  const sw = readFileSync(join(pub, 'sw.js'), 'utf8');

  it('ignores non-GET requests and other origins (Supabase)', () => {
    expect(sw).toMatch(/if \(req\.method !== 'GET'\) return;/);
    expect(sw).toMatch(/if \(url\.origin !== self\.location\.origin\) return;/);
  });

  it('never queues background writes', () => {
    expect(sw).not.toMatch(/addEventListener\('(sync|periodicsync)'|indexedDB/);
  });
});
