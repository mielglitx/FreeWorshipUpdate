const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const JSZip = require('jszip');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const RELEASE_DIR = path.join(ROOT, 'release');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;
const REPO_BASE = 'https://github.com/mielglitx/FreeWorshipUpdate/releases/download';

// Only include lightweight web UI files (excludes 32MB bibles/, 5MB tour-audio/, and 30MB .apk)
const INCLUDED_ROOT_FILES = ['index.html'];
const INCLUDED_SUBDIRS = ['assets'];

function addDirToZip(zip, baseDir, relDir) {
  const fullDir = path.join(baseDir, relDir);
  if (!fs.existsSync(fullDir)) return;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const relPath = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    const fullPath = path.join(fullDir, entry.name);
    if (entry.isDirectory()) {
      addDirToZip(zip, baseDir, relPath);
    } else if (entry.isFile() && !entry.name.toLowerCase().endsWith('.apk')) {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('dist/index.html not found. Run `npm run build` first.');
    process.exit(1);
  }

  fs.mkdirSync(RELEASE_DIR, { recursive: true });
  const zip = new JSZip();

  for (const fileName of INCLUDED_ROOT_FILES) {
    const full = path.join(DIST_DIR, fileName);
    if (fs.existsSync(full)) {
      zip.file(fileName, fs.readFileSync(full));
    }
  }

  for (const sub of INCLUDED_SUBDIRS) {
    addDirToZip(zip, DIST_DIR, sub);
  }

  const zipBuf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  const patchFileName = `FreeWorship-WebPatch-${VERSION}.zip`;
  const patchFilePath = path.join(RELEASE_DIR, patchFileName);
  fs.writeFileSync(patchFilePath, zipBuf);

  const sha256 = crypto.createHash('sha256').update(zipBuf).digest('hex');
  const patchUrl = `${REPO_BASE}/v${VERSION}/${patchFileName}`;
  const minNativeArg = process.argv.find((a) => a.startsWith('--min-native='));
  const minNativeVersion = minNativeArg ? minNativeArg.split('=')[1].trim() : null;

  for (const manifestRel of ['updates.json', 'public/updates.json']) {
    const manifestPath = path.join(ROOT, manifestRel);
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.windows) {
      manifest.windows.webPatchUrl = patchUrl;
      manifest.windows.webPatchSha256 = sha256;
      manifest.windows.webPatchSizeBytes = zipBuf.length;
      if (minNativeVersion) {
        manifest.windows.minNativeVersion = minNativeVersion;
      } else if (!manifest.windows.minNativeVersion) {
        manifest.windows.minNativeVersion = VERSION;
      }
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  }

  console.log(`Built ${patchFileName} (${(zipBuf.length / 1024).toFixed(1)} KB, sha256: ${sha256.slice(0, 12)}...)`);
}

main().catch((err) => {
  console.error('buildWebPatch error:', err);
  process.exit(1);
});
