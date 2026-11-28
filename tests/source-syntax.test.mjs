import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function javascriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? javascriptFiles(path) : /\.(?:mjs|js)$/.test(entry.name) ? [path] : [];
  });
}

test('extension and companion JavaScript parse as ES modules', () => {
  const files = [
    ...javascriptFiles(join(projectRoot, 'extension/src')),
    ...javascriptFiles(join(projectRoot, 'companion')),
    ...javascriptFiles(join(projectRoot, 'scripts')),
  ];
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: readFileSync(file, 'utf8'), encoding: 'utf8',
    });
    assert.equal(result.status, 0, `${file}: ${result.stderr || result.stdout}`);
  }
});
