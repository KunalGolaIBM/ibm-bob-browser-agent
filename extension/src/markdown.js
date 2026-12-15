const INLINE_TOKEN = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_|\n)/g;

function appendInline(parent, text) {
  let cursor = 0;
  for (const match of text.matchAll(INLINE_TOKEN)) {
    const index = match.index ?? 0;
    if (index > cursor) parent.append(document.createTextNode(text.slice(cursor, index)));
    if (match[2] !== undefined) {
      let safe = false;
      try { safe = ['http:', 'https:', 'mailto:'].includes(new URL(match[3]).protocol); } catch { /* Render malformed links as plain text. */ }
      if (safe) {
        const link = document.createElement('a');
        link.href = match[3];
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = match[2];
        parent.append(link);
      } else parent.append(document.createTextNode(match[2]));
    } else if (match[4] !== undefined) {
      const code = document.createElement('code');
      code.textContent = match[4];
      parent.append(code);
    } else if (match[5] !== undefined || match[6] !== undefined) {
      const strong = document.createElement('strong');
      strong.textContent = match[5] ?? match[6];
      parent.append(strong);
    } else if (match[7] !== undefined || match[8] !== undefined) {
      const emphasis = document.createElement('em');
      emphasis.textContent = match[7] ?? match[8];
      parent.append(emphasis);
    } else if (match[9] !== undefined) parent.append(document.createElement('br'));
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parent.append(document.createTextNode(text.slice(cursor)));
}

function isBlockStart(line) {
  return /^\s*```/.test(line) || /^\s{0,3}#{1,6}\s+/.test(line)
    || /^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line) || /^\s*>\s?/.test(line);
}

export function renderMarkdown(root, markdown) {
  const lines = String(markdown ?? '').replace(/\r/g, '').split('\n');
  root.replaceChildren();
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const fence = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fence) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) codeLines.push(lines[index++]);
      if (index < lines.length) index += 1;
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      if (fence[1]) code.dataset.language = fence[1];
      code.textContent = codeLines.join('\n');
      pre.append(code);
      root.append(pre);
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const element = document.createElement(`h${heading[1].length}`);
      appendInline(element, heading[2]);
      root.append(element);
      index += 1;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote = document.createElement('blockquote');
      const parts = [];
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) parts.push(lines[index++].replace(/^\s*>\s?/, ''));
      appendInline(quote, parts.join('\n'));
      root.append(quote);
      continue;
    }

    const listMatch = line.match(/^\s*([-*+]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const ordered = /^\d/.test(listMatch[1]);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      while (index < lines.length) {
        const item = lines[index].match(/^\s*([-*+]|\d+[.)])\s+(.+)$/);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        const li = document.createElement('li');
        appendInline(li, item[2]);
        list.append(li);
        index += 1;
      }
      root.append(list);
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) paragraphLines.push(lines[index++]);
    if (!paragraphLines.length) paragraphLines.push(lines[index++]);
    const paragraph = document.createElement('p');
    appendInline(paragraph, paragraphLines.join('\n'));
    root.append(paragraph);
  }
}
