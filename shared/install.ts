import './shared.css';
import { openDialog } from './dialog';

/** Chromium only, so it is missing from TypeScript's DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

const IOS_STEPS = `
  <ol>
    <li>Tap the browser's <strong>Share</strong> button.</li>
    <li>Choose <strong>Add to Home Screen</strong>.</li>
    <li>Confirm with <strong>Add</strong>.</li>
  </ol>`;

/** iPhone, iPod or iPad. iPads report themselves as a Mac, but Macs have no touch screen. */
export function isIos({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * What the install button can do: open the browser's install prompt, explain the manual steps (iOS has no prompt),
 * or nothing (already running as an app, or the browser offers no installation), in which case it stays hidden.
 */
export function installAction(state: { standalone: boolean; canPrompt: boolean; ios: boolean }): 'prompt' | 'ios-steps' | null {
  if (state.standalone) return null;
  if (state.canPrompt) return 'prompt';
  return state.ios ? 'ios-steps' : null;
}

/** Adds an "Install app" button to `parent`, visible only while the site can be installed. */
export function showInstallButton(parent: Element): void {
  let promptEvent: BeforeInstallPromptEvent | null = null;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'app-install';
  button.textContent = 'Install app';

  const action = () =>
    installAction({
      standalone: matchMedia('(display-mode: standalone)').matches,
      canPrompt: promptEvent !== null,
      ios: isIos(navigator),
    });
  const update = () => {
    button.hidden = action() === null;
  };

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // Our button replaces the browser's own banner.
    promptEvent = event as BeforeInstallPromptEvent;
    update();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    update();
  });

  button.addEventListener('click', () => {
    if (action() === 'ios-steps') {
      openDialog('Install app', IOS_STEPS);
      return;
    }
    // An event can only prompt once; the browser sends a new one if the site is still installable.
    const event = promptEvent;
    promptEvent = null;
    update();
    event?.prompt().catch((error: unknown) => console.warn('Install prompt failed', error));
  });

  update();
  parent.append(button);
}
