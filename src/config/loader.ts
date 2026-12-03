export const LOCAL_OVERRIDE_KEY = 'runtime-config-console:override:v3';

export class ConfigLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigLoadError';
  }
}

/** Fetch a runtime config document with a timeout; never throws on HTTP errors alone. */
export async function fetchConfigText(url: string, timeoutMs = 6000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json, text/plain, */*' },
    });
    if (!response.ok) {
      throw new ConfigLoadError(`配置请求返回 HTTP ${response.status}（${url}）`);
    }
    return await response.text();
  } catch (error) {
    if (error instanceof ConfigLoadError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ConfigLoadError(`配置请求超时（超过 ${timeoutMs}ms）：${url}`);
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new ConfigLoadError(`配置请求失败：${message}（${url}）`);
  } finally {
    clearTimeout(timer);
  }
}

export interface InitialSource {
  kind: 'file' | 'local';
  url?: string;
  label: string;
}

function baseUrl(): string {
  // Vite injects BASE_URL; with base './' it is './'.
  return import.meta.env.BASE_URL || '/';
}

export function configFileUrl(name: string): string {
  const safe = encodeURIComponent(name.replace(/[^a-z0-9_-]/gi, ''));
  return `${baseUrl()}configs/${safe}.json`;
}

/** Preset files live under configs/fault-<name>.json. */
export function faultPresetUrl(name: string): string {
  return configFileUrl(`fault-${name}`);
}

export function defaultConfigUrl(): string {
  return `${baseUrl()}runtime-config.json`;
}

/**
 * Resolve the startup source from URL query overrides:
 *   ?config=fault-types      -> ./configs/fault-types.json
 *   ?configUrl=https://...   -> arbitrary URL
 * Falls back to ./runtime-config.json.
 */
export function resolveInitialFileSource(search: string = window.location.search): { url: string; label: string } {
  const params = new URLSearchParams(search);
  const explicitUrl = params.get('configUrl');
  if (explicitUrl) return { url: explicitUrl, label: explicitUrl };
  const preset = params.get('config');
  if (preset) {
    const stem = preset.replace(/\.json$/, '');
    if (stem === 'healthy' || stem === 'runtime-config') {
      return { url: defaultConfigUrl(), label: 'runtime-config.json' };
    }
    const file = stem.startsWith('fault-') ? stem : `fault-${stem}`;
    return { url: configFileUrl(file), label: `configs/${file}.json` };
  }
  return { url: defaultConfigUrl(), label: 'runtime-config.json' };
}

export function readLocalOverride(): string | null {
  try {
    return window.localStorage.getItem(LOCAL_OVERRIDE_KEY);
  } catch {
    return null;
  }
}

export function writeLocalOverride(text: string): boolean {
  try {
    window.localStorage.setItem(LOCAL_OVERRIDE_KEY, text);
    return true;
  } catch {
    return false;
  }
}

export function clearLocalOverride(): void {
  try {
    window.localStorage.removeItem(LOCAL_OVERRIDE_KEY);
  } catch {
    // Storage unavailable (private mode etc.); nothing to clear.
  }
}
