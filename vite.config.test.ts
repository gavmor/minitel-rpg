import { afterEach, describe, expect, it, vi } from 'vitest';

// The same build is published twice: under /minitel-rpg/ on GitHub Pages, and at the root of its own
// host on Fly. Only the base path differs, and it comes from the environment.
describe('the base path of the build', () => {
  afterEach(() => {
    delete process.env.BASE_PATH;
    vi.resetModules();
  });

  it('is /minitel-rpg/, for GitHub Pages, unless told otherwise', async () => {
    delete process.env.BASE_PATH;
    const config = (await import('./vite.config.ts')).default;
    expect(config.base).toBe('/minitel-rpg/');
  });

  it('is BASE_PATH when it is set, so a host that serves from / can say so', async () => {
    process.env.BASE_PATH = '/';
    const config = (await import('./vite.config.ts')).default;
    expect(config.base).toBe('/');
  });
});
