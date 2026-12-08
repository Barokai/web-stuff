/**
 * Registers the service worker that makes the tools work offline after the first visit.
 * `sw.js` lives next to `manifest.webmanifest` at the site root, which is a different relative
 * path from every page, so it is resolved from the manifest link (Vite rewrites that per base).
 */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) return;

  const swUrl = new URL('sw.js', manifest.href);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(swUrl).catch((error) => console.warn('Service worker registration failed', error));
  });
}
