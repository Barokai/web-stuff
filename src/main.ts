import { showVersion } from '../shared/version';
import { registerServiceWorker } from '../shared/pwa';
import readme from '../README.md?raw';
import { renderDocs } from '../shared/docs';

renderDocs(readme);

registerServiceWorker();
showVersion();
