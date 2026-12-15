#!/usr/bin/env node
import { mkdir, readFile, writeFile, chmod } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const extensionId = process.argv[2];
if (platform() !== 'darwin') {
  console.error('This registration script currently supports macOS Chrome only.');
  process.exit(1);
}
if (!extensionId || !/^[a-p]{32}$/.test(extensionId)) {
  console.error('Usage: node companion/register.mjs <32-character Chrome extension ID>');
  process.exit(1);
}

async function envValue(name) {
  try {
    const contents = await readFile(resolve(root, '.env'), 'utf8');
    for (const rawLine of contents.split(/\r?\n/)) {
      const match = rawLine.trim().match(new RegExp(`^(?:export\\s+)?${name}\\s*=\\s*(.*)$`));
      if (!match) continue;
      let value = match[1].trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      else value = value.replace(/\s+#.*$/, '').trim();
      return value;
    }
  } catch { /* .env is optional; use PATH resolution below. */ }
  return '';
}
const configuredCommand = process.env.BOB_COMMAND || await envValue('BOB_COMMAND');
const located = configuredCommand ? null : spawnSync('which', ['bob'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const bobPath = configuredCommand || (located?.status === 0 ? located.stdout.trim() : '');
if (!bobPath || !bobPath.startsWith('/')) {
  console.error('Could not resolve an absolute Bob Shell executable. Set BOB_COMMAND in the local .env, then rerun registration.');
  process.exit(1);
}

const nodePath = process.execPath;
const hostScript = resolve(here, 'native-host.mjs');
const launcher = resolve(here, '.native-host-launcher.sh');
function quoteShell(value) { return `'${value.replaceAll("'", "'\\''")}'`; }
// Chrome launches native hosts with a small system PATH, which often omits the
// Node directory used by npm-installed Bob Shell shims (#!/usr/bin/env node).
// Keep the runtime and Bob executable directories available without depending
// on Chrome inheriting the user's interactive shell environment.
const hostPath = [...new Set([
  dirname(nodePath),
  dirname(bobPath),
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
  '/usr/sbin',
  '/sbin',
])].join(':');
const launcherText = `#!/bin/sh\nexport PATH=${quoteShell(hostPath)}\nexport BOB_COMMAND=${quoteShell(bobPath)}\nexec ${quoteShell(nodePath)} ${quoteShell(hostScript)}\n`;
await writeFile(launcher, launcherText, { mode: 0o700 });
await chmod(launcher, 0o700);
const host = {
  name: 'com.ibm.bob_browser_agent',
  description: 'Local IBM Bob Browser Agent companion',
  path: launcher,
  type: 'stdio',
  allowed_origins: [`chrome-extension://${extensionId}/`],
};
const manifestDir = resolve(homedir(), 'Library/Application Support/Google/Chrome/NativeMessagingHosts');
await mkdir(manifestDir, { recursive: true, mode: 0o700 });
const manifestPath = resolve(manifestDir, `${host.name}.json`);
await writeFile(manifestPath, `${JSON.stringify(host, null, 2)}\n`, { mode: 0o600 });
await chmod(manifestPath, 0o600).catch(() => {});
console.log(`Registered ${host.name} for extension ${extensionId}.`);
console.log(`Native host manifest: ${manifestPath}`);
console.log('Restart Chrome before connecting. The Bob key remains in the companion .env and is not copied into the host manifest.');
