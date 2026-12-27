import { describe, expect, it } from 'vitest';
import changelog from '../CHANGELOG.md?raw';
import pkg from '../package.json' with { type: 'json' };
import { changelogHtml } from './changelog';

describe('changelogHtml', () => {
  it('leaves out the title and the comment and lowers the headings', () => {
    const html = changelogHtml('# Changelog\r\n\r\n<!-- ## 9.9.9 -->\r\n\r\n## 1.1.0 – 2026-12-10\r\n\r\n- **Sun:** new\r\n');
    expect(html).toContain('<h3>1.1.0 – 2026-12-10</h3>');
    expect(html).toContain('<li><strong>Sun:</strong> new</li>');
    expect(html).not.toMatch(/9\.9\.9|Changelog/);
  });
});

describe('CHANGELOG.md', () => {
  const headings = [...changelog.replace(/<!--[\s\S]*?-->/g, '').matchAll(/^## (.*?)\r?$/gm)].map((match) => match[1] ?? '');

  it('starts with the version in package.json', () => {
    expect(headings[0]?.split(' – ')[0]).toBe(pkg.version);
  });

  it('has only headings like "1.2.3 – YYYY-MM-DD", newest first', () => {
    for (const heading of headings) expect(heading).toMatch(/^\d+\.\d+\.\d+ – \d{4}-\d{2}-\d{2}$/);
    const dates = headings.map((heading) => heading.slice(-10));
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
