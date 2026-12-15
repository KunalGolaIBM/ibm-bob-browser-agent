import assert from 'node:assert/strict';
import test from 'node:test';
import { renderMarkdown } from '../extension/src/markdown.js';

class FakeNode {
  constructor(tag, text = '') { this.tag = tag; this.children = []; this.text = text; this.dataset = {}; this.attributes = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; this.text = ''; }
  setAttribute(name, value) { this.attributes[name] = value; }
  set textContent(value) { this.children = []; this.text = String(value); }
  get textContent() { return this.text + this.children.map((child) => child.textContent).join(''); }
}

function serialize(node) {
  if (!node.tag) return node.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const children = node.text ? serialize({ text: node.text }) : '';
  return `<${node.tag}>${children}${node.children.map(serialize).join('')}</${node.tag}>`;
}

test('renders common Markdown blocks and inline emphasis into safe DOM nodes', () => {
  globalThis.document = {
    createElement: (tag) => new FakeNode(tag),
    createTextNode: (text) => new FakeNode(null, String(text)),
  };
  const root = new FakeNode('div');
  renderMarkdown(root, '# Summary\n\nA **bold** point with `code`.\n\n- First\n- Second\n\n```js\nconst answer = 42;\n```');
  const html = serialize(root);
  assert.match(html, /<h1>Summary<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul><li>First<\/li><li>Second<\/li><\/ul>/);
  assert.match(html, /<pre><code>const answer = 42;<\/code><\/pre>/);
});

test('treats raw HTML and unsafe links as text rather than executable markup', () => {
  const root = new FakeNode('div');
  renderMarkdown(root, '<img src=x onerror=alert(1)> [bad](javascript:alert(1))');
  const html = serialize(root);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<a>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});
