/** Notice to show for an AudioContext state, or null when everything is fine. */
export function audioHint(state: string): string | null {
  switch (state) {
    case 'suspended':
      return 'Audio is paused by the browser. Click or tap anywhere to continue.';
    case 'interrupted':
      return 'Audio was interrupted (for example by a call). Tap anywhere to continue.';
    default:
      return null;
  }
}

export function microphoneLostMessage(label?: string): string {
  const name = label ? ` "${label}"` : '';
  return `The microphone${name} was disconnected. Plug it back in to continue automatically, or pick another one under "Change Microphone".`;
}

interface Resumable {
  state: string;
  resume(): Promise<void>;
}

/**
 * Browsers keep an AudioContext suspended until the user interacts with the page. Resumes `context` on the next
 * interaction (retrying until it is running). Returns a function that removes the listeners.
 */
export function resumeOnGesture(context: Resumable, target: EventTarget, events: readonly string[] = ['pointerdown', 'keydown']): () => void {
  const cleanup = () => events.forEach(name => target.removeEventListener(name, handler));
  const handler = async () => {
    try {
      await context.resume();
    } catch {
      // still blocked: keep waiting for the next interaction
    }
    if (context.state === 'running') cleanup();
  };
  events.forEach(name => target.addEventListener(name, handler));
  return cleanup;
}
