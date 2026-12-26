import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
const offlineDir = path.join(rootDir, 'offline');

if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ does not exist. Run "npm run build" first.');
  process.exit(1);
}

fs.rmSync(offlineDir, { recursive: true, force: true });
fs.cpSync(distDir, offlineDir, { recursive: true, force: true });

// Ensure offline launcher script has executable bit on Unix
const shPath = path.join(offlineDir, 'start-mac-linux.sh');
if (fs.existsSync(shPath)) {
  try {
    fs.chmodSync(shPath, 0o755);
  } catch {
    // Ignore chmod errors on Windows
  }
}

console.log('Offline bundle synced cleanly to ./offline/');
