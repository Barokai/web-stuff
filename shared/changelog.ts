import { marked } from 'marked';

/** Renders CHANGELOG.md (trusted, part of this repo) without its title and comment, one heading level lower. */
export function changelogHtml(markdown: string): string {
  const releases = markdown
    .replaceAll('\r\n', '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^# .*$/m, '')
    .replace(/^## /gm, '### ');
  return marked.parse(releases, { async: false });
}
