import { showVersion } from '../../shared/version';
import { showInstallButton } from '../../shared/install';
import { registerServiceWorker } from '../../shared/pwa';
import readme from '../README.md?raw';
import { renderDocs } from '../../shared/docs';
import { NetworkCalculator, type NetworkInfo } from './lib/network';
import { aggregateBlocks, compareBlocks, describeRelation, splitBlock } from './lib/subnets';
import { explainCidr, parseList } from './lib/validation';
import { blockRows, toCsv, toJson, toText } from './lib/export';
import type { Block } from './lib/network';

document.addEventListener('DOMContentLoaded', () => {
  const cidrInput = document.getElementById('cidrInput') as HTMLInputElement;
  const calculateBtn = document.getElementById('calculateBtn') as HTMLButtonElement;
  const ipCheckInput = document.getElementById('ipCheckInput') as HTMLInputElement;
  const checkBtn = document.getElementById('checkBtn') as HTMLButtonElement;
  const networkInfo = document.getElementById('networkInfo') as HTMLDivElement;
  const checkResult = document.getElementById('checkResult') as HTMLDivElement;

  const calculator = new NetworkCalculator();

  // Add keypress handlers
  cidrInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
      calculateBtn.click();
    }
  });

  ipCheckInput.addEventListener('keypress', (event) => {
    if (event.key === 'Enter') {
      checkBtn.click();
    }
  });

  calculateBtn.addEventListener('click', () => {
    try {
      const result = calculator.calculateCIDR(cidrInput.value.trim());
      displayNetworkInfo(result);

      // If IP check input has a value, trigger check
      if (ipCheckInput.value.trim()) {
        checkBtn.click();
      }
    } catch (error) {
      const message = explainCidr(cidrInput.value) ?? 'Invalid CIDR notation';
      networkInfo.replaceChildren();
      const item = document.createElement('div');
      item.className = 'info-item error';
      item.setAttribute('role', 'alert');
      item.textContent = message;
      networkInfo.append(item);
    }
  });

  checkBtn.addEventListener('click', () => {
    try {
      const ip = ipCheckInput.value.trim();
      const cidr = cidrInput.value.trim();
      const isInRange = calculator.isIPInRange(ip, cidr);

      checkResult.className = `check-result ${isInRange ? 'success' : 'error'}`;
      checkResult.textContent = isInRange
        ? `✓ IP ${ip} is within the range of ${cidr}`
        : `✗ IP ${ip} is NOT within the range of ${cidr}`;
    } catch (error) {
      checkResult.className = 'check-result error';
      checkResult.textContent = 'Invalid IP address or CIDR notation';
    }
  });

  const splitPrefix = document.getElementById('splitPrefix') as HTMLInputElement;
  const splitBtn = document.getElementById('splitBtn') as HTMLButtonElement;
  const splitResult = document.getElementById('splitResult') as HTMLDivElement;
  const splitList = document.getElementById('splitList') as HTMLOListElement;
  const compareInput = document.getElementById('compareInput') as HTMLInputElement;
  const compareBtn = document.getElementById('compareBtn') as HTMLButtonElement;
  const compareResult = document.getElementById('compareResult') as HTMLDivElement;

  /** Adds Copy / CSV / JSON buttons to `bar` for the blocks returned by `getBlocks`. */
  function setupExport(bar: HTMLElement, getBlocks: () => Block[]) {
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    const add = (label: string, action: () => void) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      button.textContent = label;
      button.addEventListener('click', action);
      bar.append(button);
    };
    const download = (name: string, text: string, type: string) => {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      URL.revokeObjectURL(url);
    };
    add('Copy', async () => {
      try {
        await navigator.clipboard.writeText(toText(blockRows(calculator, getBlocks())));
        status.textContent = 'Copied';
      } catch {
        status.textContent = 'Copying is not available here';
      }
    });
    add('Download CSV', () => download('ranges.csv', toCsv(blockRows(calculator, getBlocks())), 'text/csv'));
    add('Download JSON', () => download('ranges.json', toJson(blockRows(calculator, getBlocks())), 'application/json'));
    bar.append(status);
  }

  let splitBlocks: Block[] = [];
  let mergedBlocks: Block[] = [];
  const splitExport = document.getElementById('splitExport') as HTMLDivElement;
  const aggregateExport = document.getElementById('aggregateExport') as HTMLDivElement;
  setupExport(splitExport, () => splitBlocks);
  setupExport(aggregateExport, () => mergedBlocks);

  function showMessage(target: HTMLElement, text: string, kind: 'success' | 'error' | '') {
    target.className = `check-result ${kind}`.trim();
    target.textContent = text;
  }

  splitBtn.addEventListener('click', () => {
    splitList.replaceChildren();
    splitBlocks = [];
    splitExport.hidden = true;
    try {
      const block = calculator.parseBlock(cidrInput.value);
      const subnets = splitBlock(block, Number(splitPrefix.value));
      for (const subnet of subnets) {
        const info = calculator.calculateCIDR(calculator.formatBlock(subnet));
        const item = document.createElement('li');
        item.textContent = `${calculator.formatBlock(subnet)} `;
        const range = document.createElement('small');
        range.textContent = `${info.firstHost} – ${info.lastHost}`;
        item.append(range);
        splitList.append(item);
      }
      splitBlocks = subnets;
      splitExport.hidden = false;
      showMessage(splitResult, `${calculator.formatBlock(block)} split into ${subnets.length.toLocaleString()} subnet(s) of /${splitPrefix.value}`, 'success');
    } catch (error) {
      const explained = explainCidr(cidrInput.value);
      showMessage(splitResult, explained ?? (error instanceof Error ? error.message : 'Invalid input'), 'error');
    }
  });

  const aggregateInput = document.getElementById('aggregateInput') as HTMLTextAreaElement;
  const aggregateBtn = document.getElementById('aggregateBtn') as HTMLButtonElement;
  const aggregateResult = document.getElementById('aggregateResult') as HTMLDivElement;
  const aggregateList = document.getElementById('aggregateList') as HTMLOListElement;

  aggregateBtn.addEventListener('click', () => {
    aggregateList.replaceChildren();
    mergedBlocks = [];
    aggregateExport.hidden = true;
    const entries = parseList(aggregateInput.value);
    if (entries.length === 0) {
      showMessage(aggregateResult, 'Enter at least one range', 'error');
      return;
    }
    const blocks: Block[] = [];
    for (const entry of entries) {
      try {
        blocks.push(calculator.parseBlock(entry));
      } catch {
        showMessage(aggregateResult, `"${entry}": ${explainCidr(entry) ?? 'Invalid CIDR notation'}`, 'error');
        return;
      }
    }
    mergedBlocks = aggregateBlocks(blocks);
    for (const block of mergedBlocks) {
      const item = document.createElement('li');
      item.textContent = calculator.formatBlock(block);
      aggregateList.append(item);
    }
    aggregateExport.hidden = false;
    showMessage(aggregateResult, `${entries.length} range(s) merged into ${mergedBlocks.length}`, 'success');
  });

  compareBtn.addEventListener('click', () => {
    try {
      const a = calculator.parseBlock(cidrInput.value);
      const b = calculator.parseBlock(compareInput.value);
      showMessage(compareResult, describeRelation(compareBlocks(a, b), calculator.formatBlock(a), calculator.formatBlock(b)), 'success');
    } catch (error) {
      const first = explainCidr(cidrInput.value);
      const second = explainCidr(compareInput.value);
      showMessage(compareResult, first ? `First range: ${first}` : second ? `Second range: ${second}` : 'Invalid CIDR notation', 'error');
    }
  });

  function displayNetworkInfo(info: NetworkInfo) {
    networkInfo.innerHTML = `
      <div class="info-item">
        <div class="info-label">Network Address</div>
        <div class="info-value">${info.networkAddress}</div>
      </div>
      ${
        info.broadcastAddress === null
          ? ''
          : `<div class="info-item">
        <div class="info-label">Broadcast Address</div>
        <div class="info-value">${info.broadcastAddress}</div>
      </div>`
      }
      <div class="info-item">
        <div class="info-label">First Host</div>
        <div class="info-value">${info.firstHost}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Last Host</div>
        <div class="info-value">${info.lastHost}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Usable Hosts</div>
        <div class="info-value">${info.usableHosts.toLocaleString()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Total Addresses</div>
        <div class="info-value">${info.totalAddresses.toLocaleString()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Subnet Mask</div>
        <div class="info-value">${info.subnetMask}</div>
      </div>
    `;
  }
});

renderDocs(readme);

registerServiceWorker();
showInstallButton(showVersion());
