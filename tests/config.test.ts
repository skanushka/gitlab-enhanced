import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('throws error when GITLAB_TOKEN is not provided', () => {
    expect(() => loadConfig({})).toThrow(/GITLAB_TOKEN is required/);
  });

  it('loads valid configuration with defaults', () => {
    const config = loadConfig({
      GITLAB_TOKEN: 'glpat-secret-token',
    });

    expect(config.gitlabToken).toBe('glpat-secret-token');
    expect(config.gitlabBaseUrl).toBe('https://gitlab.com/api/v4');
    expect(config.requestTimeoutMs).toBe(20000);
    expect(config.readOnlyMode).toBe(false);
    expect(config.maxRetries).toBe(3);
  });

  it('supports custom base URL and options', () => {
    const config = loadConfig({
      GITLAB_TOKEN: 'token123',
      GITLAB_BASE_URL: 'https://gitlab.example.corp/api/v4/',
      GITLAB_REQUEST_TIMEOUT_MS: '45000',
      GITLAB_READ_ONLY: 'true',
      GITLAB_MAX_RETRIES: '5',
    });

    expect(config.gitlabToken).toBe('token123');
    expect(config.gitlabBaseUrl).toBe('https://gitlab.example.corp/api/v4/');
    expect(config.requestTimeoutMs).toBe(45000);
    expect(config.readOnlyMode).toBe(true);
    expect(config.maxRetries).toBe(5);
  });
});
