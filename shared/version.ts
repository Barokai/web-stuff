/** Appends a small "web-stuff vX.Y.Z" line to the page footer. The version comes from package.json. */
export function showVersion(): void {
  const footer = document.createElement('div');
  footer.className = 'app-version';
  footer.textContent = `web-stuff v${__APP_VERSION__}`;
  footer.style.cssText = 'text-align: center; opacity: 0.5; font-size: 0.8rem; padding: 1.5rem 0 1rem;';
  document.body.append(footer);
}
