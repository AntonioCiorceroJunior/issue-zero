import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const SKIP_DIRS = new Set(['node_modules', 'dist']);

const FORBIDDEN_CODE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'window.speechSynthesis', regex: /window\.speechSynthesis/i },
  { label: 'speechSynthesis', regex: /\bspeechSynthesis\b/i },
  { label: 'SpeechSynthesisUtterance', regex: /\bSpeechSynthesisUtterance\b/i },
  { label: '/api/tts', regex: /\/api\/tts\b/i },
  { label: 'text-to-speech', regex: /text-to-speech/i },
  { label: 'tts_audio', regex: /\btts_audio\b/i },
];

const FORBIDDEN_VOICE_AUDIO_EXT_RE =
  /(voice|speech|narrat|dialog|tts|spoken).*\.(mp3|wav|ogg)$/i;

function collectFiles(targetDir: string): string[] {
  if (!fs.existsSync(targetDir)) {
    return [];
  }

  const files: string[] = [];
  for (const entry of fs.readdirSync(targetDir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) {
      continue;
    }

    const fullPath = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('no spoken audio / TTS policy', () => {
  it('contains no speechSynthesis, TTS endpoints, or spoken audio files in src/ or index.html', () => {
    const targets: string[] = [...collectFiles(path.join(REPO_ROOT, 'src'))];
    const indexHtml = path.join(REPO_ROOT, 'index.html');
    if (fs.existsSync(indexHtml)) {
      targets.push(indexHtml);
    }

    const violations: string[] = [];

    for (const filePath of targets) {
      const relPath = path.relative(REPO_ROOT, filePath).replaceAll('\\', '/');

      if (FORBIDDEN_VOICE_AUDIO_EXT_RE.test(path.basename(filePath))) {
        violations.push(`${relPath}: forbidden spoken audio filename`);
      }

      if (/\.(mp3|wav|ogg)$/i.test(filePath)) {
        continue;
      }

      const content = fs.readFileSync(filePath, 'utf8');
      for (const pattern of FORBIDDEN_CODE_PATTERNS) {
        if (pattern.regex.test(content)) {
          violations.push(`${relPath}: forbidden pattern "${pattern.label}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
