import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = process.cwd();
const MANIFEST_PATH = path.join(REPO_ROOT, 'docs', 'ASSET_MANIFEST.csv');
const PUBLIC_ASSETS_DIR = path.join(REPO_ROOT, 'public', 'assets');
const EXPECTED_HEADER =
  'asset_path,type,source,license,author_or_tool,date_added,notes';
const COMMERCIAL_SAFE_LICENSE_RE =
  /^(MIT|Apache-2\.0|BSD(-2-Clause|-3-Clause)?|ISC|CC0(-1\.0)?|Proprietary-Original)$/i;
const COPYLEFT_RE = /(GPL|AGPL|LGPL)/i;

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function listFilesRecursive(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function normalizeAssetPath(value) {
  return value.replaceAll('\\', '/').replace(/^\.\//, '');
}

const errors = [];

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error(`ERROR: Missing manifest file at ${MANIFEST_PATH}`);
  process.exit(1);
}

const raw = fs.readFileSync(MANIFEST_PATH, 'utf8').replace(/^\uFEFF/, '');
const lines = raw.split(/\r?\n/);
const header = (lines[0] ?? '').trim();

if (header !== EXPECTED_HEADER) {
  errors.push(
    `Invalid CSV header in docs/ASSET_MANIFEST.csv.\n  Expected: ${EXPECTED_HEADER}\n  Actual:   ${header}`,
  );
}

const registeredPaths = new Set();

for (let i = 1; i < lines.length; i += 1) {
  const rawLine = lines[i];
  if (!rawLine || rawLine.trim() === '') {
    continue;
  }

  const rowNumber = i + 1;
  const fields = parseCsvLine(rawLine);
  if (fields.length < 7) {
    errors.push(
      `Row ${rowNumber}: expected 7 columns, found ${fields.length} (${rawLine})`,
    );
    continue;
  }

  const [assetPath, , , license] = fields;
  const normalizedPath = normalizeAssetPath(assetPath);
  if (!normalizedPath) {
    errors.push(`Row ${rowNumber}: asset_path is empty`);
  } else {
    registeredPaths.add(normalizedPath);
  }

  if (COPYLEFT_RE.test(license)) {
    errors.push(
      `Row ${rowNumber} (${normalizedPath}): forbidden copyleft license "${license}"`,
    );
  } else if (!COMMERCIAL_SAFE_LICENSE_RE.test(license)) {
    errors.push(
      `Row ${rowNumber} (${normalizedPath}): license "${license}" is not in the commercial-safe allowlist`,
    );
  }
}

if (fs.existsSync(PUBLIC_ASSETS_DIR)) {
  const files = listFilesRecursive(PUBLIC_ASSETS_DIR);
  for (const file of files) {
    const relPath = normalizeAssetPath(path.relative(REPO_ROOT, file));
    if (!registeredPaths.has(relPath)) {
      errors.push(
        `Unregistered asset in public/assets: "${relPath}" is missing from docs/ASSET_MANIFEST.csv`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error('Asset manifest check FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `OK: docs/ASSET_MANIFEST.csv valid (${registeredPaths.size} registered asset(s)).`,
);
