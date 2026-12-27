import './shared.css';
import changelog from '../CHANGELOG.md?raw';
import { changelogHtml } from './changelog';
import { openDialog } from './dialog';

const REPO_URL = 'https://github.com/Barokai/web-stuff';

/** Keep in sync with what the tools really store (search for `localStorage`). */
const ABOUT = `
  <p>Small browser tools: audio visualizer, network calculator and camera filters. Version ${__APP_VERSION__}.</p>

  <h3>Everything runs on your device</h3>
  <p>Microphone audio, audio files, photos and IP addresses you enter are processed in your browser and never uploaded.
    There is no backend, no account, no analytics, no tracking, no ads and no cookies.</p>

  <h3>Stored in this browser</h3>
  <ul>
    <li>Audio Visualizer: your saved presets and the ID of the microphone you selected.</li>
    <li>A copy of the app's own files, so it works offline.</li>
  </ul>
  <p>To remove it all, clear this site's data in your browser settings.</p>

  <h3>Not stored</h3>
  <p>Audio, photos, recordings and network calculations are gone when you close the page, unless you download them.</p>

  <h3>Hosting</h3>
  <p>The site is served by GitHub Pages. As with any web host, GitHub sees your IP address when the page loads and may log
    it; see the <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
    target="_blank" rel="noopener noreferrer">GitHub privacy statement</a>.</p>

  <h3>Source code</h3>
  <p><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">github.com/Barokai/web-stuff</a></p>

  <details>
    <summary>What's new</summary>
    ${changelogHtml(changelog)}
  </details>`;

/**
 * Appends the page footer with a "web-stuff vX.Y.Z" button that opens the "About" overlay, and returns the footer.
 * The version comes from package.json.
 */
export function showVersion(): HTMLElement {
  const footer = document.createElement('div');
  footer.className = 'app-version';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'app-version-button';
  button.textContent = `web-stuff v${__APP_VERSION__} · About`;
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openDialog('About web-stuff', ABOUT));

  footer.append(button);
  document.body.append(footer);
  return footer;
}
