import type { ComicCoverData, ComicPanel } from '../engine/types';

export interface LlmProvider {
  name: string;
  generateJson(prompt: string, signal: AbortSignal): Promise<unknown>;
}

const VALID_TONES = new Set<ComicPanel['tone']>(['action', 'comedy', 'drama']);

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions?/gi,
  /disregard\s+(all\s+)?previous\s+instructions?/gi,
  /override\s+(system\s+)?instructions?/gi,
  /system\s+prompt/gi,
  /you\s+are\s+now\b/gi,
  /<\|im_start\|>/gi,
  /<\|im_end\|>/gi,
  /\[\/?INST\]/gi,
  /\b(system|assistant)\s*:/gi,
];

export function createNullLlmProvider(): LlmProvider {
  return {
    name: 'null-offline',
    async generateJson(): Promise<unknown> {
      throw new Error('No LLM provider configured');
    },
  };
}

export function sanitizePromptInput(text: string, maxLen = 200): string {
  if (typeof text !== 'string') {
    return '';
  }

  let cleaned = text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/```/g, '');

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  const safeMax = Math.max(0, Math.floor(maxLen));
  if (cleaned.length > safeMax) {
    return cleaned.slice(0, safeMax).trim();
  }
  return cleaned;
}

function asNonEmptyString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen).trim() : trimmed;
}

export function validateComicCoverData(
  raw: unknown,
  editionNumber: number,
): ComicCoverData | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const headline = asNonEmptyString(record.headline, 120);
  const subtitle = asNonEmptyString(record.subtitle, 180);
  const mvpHeroTitle = asNonEmptyString(record.mvpHeroTitle, 80);
  const mvpBadge = asNonEmptyString(record.mvpBadge, 48);
  const cliffhanger = asNonEmptyString(record.cliffhanger, 200);

  if (!headline || !subtitle || !mvpHeroTitle || !mvpBadge || !cliffhanger) {
    return null;
  }

  if (!Array.isArray(record.panels) || record.panels.length !== 3) {
    return null;
  }

  const panels: ComicPanel[] = [];
  for (const item of record.panels) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return null;
    }
    const p = item as Record<string, unknown>;
    const speaker = asNonEmptyString(p.speaker, 60);
    const text = asNonEmptyString(p.text, 240);
    const tone = p.tone;

    if (
      !speaker ||
      !text ||
      typeof tone !== 'string' ||
      !VALID_TONES.has(tone as ComicPanel['tone'])
    ) {
      return null;
    }

    panels.push({
      speaker,
      text,
      tone: tone as ComicPanel['tone'],
    });
  }

  return {
    editionNumber,
    headline,
    subtitle,
    mvpHeroTitle,
    mvpBadge,
    panels,
    cliffhanger,
    source: 'llm',
  };
}

export async function invokeLlmWithFallback(
  provider: LlmProvider | undefined,
  prompt: string,
  editionNumber: number,
  fallback: () => ComicCoverData,
  timeoutMs = 1800,
): Promise<ComicCoverData> {
  const safeFallback = (): ComicCoverData => ({
    ...fallback(),
    source: 'offline-deterministic',
  });

  if (!provider) {
    return safeFallback();
  }

  const boundedTimeout = Math.min(Math.max(Math.floor(timeoutMs), 10), 2000);
  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        controller.abort();
        reject(new Error(`LLM timeout after ${boundedTimeout}ms`));
      }, boundedTimeout);
    });

    const raw = await Promise.race([
      provider.generateJson(prompt, controller.signal),
      timeoutPromise,
    ]);

    const validated = validateComicCoverData(raw, editionNumber);
    if (!validated) {
      return safeFallback();
    }
    return validated;
  } catch {
    return safeFallback();
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}
