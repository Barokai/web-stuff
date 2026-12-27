import './shared.css';

/**
 * Opens a modal overlay with `html` as its content. It closes with the button, Escape or a tap outside.
 * `html` must be trusted, static markup.
 */
export function openDialog(title: string, html: string): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog';
  dialog.setAttribute('aria-label', title);
  // Focus the heading: focusing the button at the end would open long content scrolled to the bottom.
  dialog.innerHTML = `
    <div class="app-dialog-content">
      <h2 tabindex="-1" autofocus>${title}</h2>
      ${html}
      <form method="dialog" class="app-dialog-actions"><button class="app-dialog-close">Close</button></form>
    </div>`;

  // The content fills the dialog, so a click on the dialog itself is a click on the backdrop.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  // Keep the page's keyboard shortcuts (audio visualizer) from firing behind the overlay.
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove());

  document.body.append(dialog);
  dialog.showModal();
}
