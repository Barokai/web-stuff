import { describe, expect, it } from 'vitest';
import { buildServiceWorker } from './service-worker';

const files = new Map<string, string>([
  ['index.html', 'a'],
  ['network-tools/index.html', 'b'],
  ['assets/main-abc.js', 'c'],
  ['sw.js', 'old'],
]);

describe('buildServiceWorker', () => {
  it('precaches every file with relative URLs, pages also as directories, and skips itself', () => {
    const source = buildServiceWorker(files);
    for (const url of ['./', './index.html', './network-tools/', './network-tools/index.html', './assets/main-abc.js']) {
      expect(source).toContain(`"${url}"`);
    }
    expect(source).not.toContain('./sw.js');
  });

  it('changes the cache name when content changes, and not otherwise', () => {
    const name = (f: Map<string, string>) => /web-stuff-[0-9a-f]{12}/.exec(buildServiceWorker(f))?.[0];
    expect(name(files)).toBe(name(new Map(files)));
    expect(name(files)).not.toBe(name(new Map(files).set('index.html', 'changed')));
  });
});

describe('generated service worker', () => {
  function load() {
    const listeners: Record<string, (event: any) => void> = {};
    const store = new Map<string, Map<string, string>>([
      ['web-stuff-old', new Map()],
      ['other-app-1', new Map([['https://x.test/web-stuff/other.json', 'foreign']])],
    ]);
    const fetched: string[] = [];
    const cachesMock = {
      open: async (name: string) => {
        const cache = store.get(name) ?? new Map<string, string>();
        store.set(name, cache);
        return {
          addAll: async (reqs: { url: string }[]) => reqs.forEach((r) => cache.set(r.url, 'cached')),
          match: async (request: { url: string }) => cache.get(request.url),
        };
      },
      keys: async () => [...store.keys()],
      delete: async (name: string) => store.delete(name),
      match: async (request: { url: string }) => {
        for (const cache of store.values()) if (cache.has(request.url)) return cache.get(request.url);
      },
    };
    const self = {
      addEventListener: (type: string, fn: (event: any) => void) => (listeners[type] = fn),
      location: { origin: 'https://x.test' },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    };
    class Request {
      url: string;
      constructor(url: string) {
        this.url = new URL(url, 'https://x.test/web-stuff/').href;
      }
    }
    new Function('self', 'caches', 'Request', 'fetch', buildServiceWorker(files))(self, cachesMock, Request, async (r: { url: string }) => {
      fetched.push(r.url);
      return 'network';
    });
    return { listeners, store, fetched };
  }

  it('precaches on install, drops only its own old caches on activate, serves cache-first for same-origin GETs only', async () => {
    const { listeners, store, fetched } = load();
    let pending: Promise<unknown> = Promise.resolve();
    const wait = { waitUntil: (p: Promise<unknown>) => (pending = p) };

    listeners.install(wait);
    await pending;
    expect([...store.keys()].some((k) => k.startsWith('web-stuff-') && k !== 'web-stuff-old')).toBe(true);

    listeners.activate(wait);
    await pending;
    expect(store.has('web-stuff-old')).toBe(false);
    expect([...store.keys()].filter((k) => k.startsWith('web-stuff-'))).toHaveLength(1);
    // Other apps on the same origin (barokai.github.io) keep theirs.
    expect(store.has('other-app-1')).toBe(true);

    const respond = async (url: string, method = 'GET') => {
      let result: unknown = 'untouched';
      listeners.fetch({ request: { url, method }, respondWith: (p: Promise<unknown>) => (result = p) });
      return result;
    };
    expect(await respond('https://x.test/web-stuff/network-tools/')).toBe('cached');
    expect(await respond('https://x.test/web-stuff/other.json')).toBe('network');
    expect(await respond('https://other.test/a.js')).toBe('untouched');
    expect(await respond('https://x.test/web-stuff/a', 'POST')).toBe('untouched');
    expect(fetched).toHaveLength(1);
  });
});
