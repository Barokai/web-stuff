import { showVersion } from '../shared/version';
import { showInstallButton } from '../shared/install';
import { registerServiceWorker } from '../shared/pwa';
import readme from '../README.md?raw';
import { renderDocs } from '../shared/docs';

renderDocs(readme);

registerServiceWorker();
showVersion();
showInstallButton(document.querySelector('header')!);
