import { describe, expect, it } from 'vitest';
import {
  configFileUrl,
  faultPresetUrl,
  resolveInitialFileSource,
} from './loader';

describe('loader source resolution', () => {
  it('builds config file URLs', () => {
    expect(configFileUrl('runtime-config')).toMatch(/configs\/runtime-config\.json$/);
  });

  it('prefixes preset names with fault-', () => {
    expect(faultPresetUrl('types')).toMatch(/configs\/fault-types\.json$/);
    expect(faultPresetUrl('corrupt')).toMatch(/configs\/fault-corrupt\.json$/);
  });

  it('resolves short ?config= ids to fault files', () => {
    const source = resolveInitialFileSource('?config=stale');
    expect(source.url).toMatch(/configs\/fault-stale\.json$/);
    expect(source.label).toBe('configs/fault-stale.json');
  });

  it('accepts full fault- stem in ?config=', () => {
    const source = resolveInitialFileSource('?config=fault-ancient');
    expect(source.url).toMatch(/configs\/fault-ancient\.json$/);
  });

  it('maps ?config=healthy to the default runtime file', () => {
    const source = resolveInitialFileSource('?config=healthy');
    expect(source.url).toMatch(/runtime-config\.json$/);
    expect(source.label).toBe('runtime-config.json');
  });

  it('supports arbitrary ?configUrl and defaults to runtime-config.json', () => {
    const custom = resolveInitialFileSource('?configUrl=https://example.com/c.json');
    expect(custom.url).toBe('https://example.com/c.json');
    const fallback = resolveInitialFileSource('');
    expect(fallback.url).toMatch(/runtime-config\.json$/);
  });
});
