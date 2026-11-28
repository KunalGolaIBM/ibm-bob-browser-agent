import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const extensionRoot = join(projectRoot, 'extension');
const outputDir = join(projectRoot, 'dist');

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Release package cannot contain symbolic links: ${relative(projectRoot, path)}`);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function validate() {
  const manifest = JSON.parse(readFileSync(join(extensionRoot, 'manifest.json'), 'utf8'));
  if (manifest.manifest_version !== 3 || !/^\d+\.\d+\.\d+$/.test(manifest.version || '')) {
    throw new Error('Extension manifest must be MV3 and use a semantic version.');
  }
  const files = walk(extensionRoot);
  for (const path of files) {
    const name = relative(extensionRoot, path).split(/[\\/]/).at(-1);
    if (/^(\.env($|\.)|.*\.(pem|key|p12|pfx)$)/i.test(name)) {
      throw new Error(`Release package contains a secret-like file: ${relative(projectRoot, path)}`);
    }
  }
  for (const asset of [manifest.background?.service_worker, manifest.side_panel?.default_path, manifest.options_page]) {
    if (asset && !files.includes(join(extensionRoot, asset))) throw new Error(`Manifest asset does not exist: ${asset}`);
  }
  return { version: manifest.version, files };
}

const { version, files } = validate();
mkdirSync(outputDir, { recursive: true });
const archivePath = join(outputDir, `ibm-bob-browser-agent-${version}.zip`);
const stagingRoot = mkdtempSync(join(tmpdir(), 'bob-extension-package-'));
try {
  for (const sourcePath of files) {
    const destination = join(stagingRoot, relative(extensionRoot, sourcePath));
    mkdirSync(join(destination, '..'), { recursive: true });
    const contents = readFileSync(sourcePath);
    if (contents.includes(Buffer.from('BEGIN PRIVATE KEY')) || contents.includes(Buffer.from('BOB_API_KEY='))) {
      throw new Error(`Potential credential material found in ${relative(extensionRoot, sourcePath)}.`);
    }
    copyFileSync(sourcePath, destination);
  }
  rmSync(archivePath, { force: true });
  execFileSync('zip', ['-X', '-qr', archivePath, '.'], { cwd: stagingRoot, stdio: 'inherit' });
  const listing = execFileSync('unzip', ['-Z1', archivePath], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  if (!listing.includes('manifest.json') || listing.some((path) => /(^|\/)(\.env($|\.)|.*\.(pem|key|p12|pfx)$)/i.test(path))) {
    throw new Error('Packaged archive failed its contents check.');
  }
  console.log(`Packaged ${version}: ${files.length} extension files -> ${relative(projectRoot, archivePath)}`);
} finally {
  rmSync(stagingRoot, { recursive: true, force: true });
}
