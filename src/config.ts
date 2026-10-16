import { z } from 'zod';

export const configSchema = z.object({
  gitlabBaseUrl: z
    .string()
    .url()
    .default('https://gitlab.com/api/v4'),
  gitlabToken: z
    .string({
      required_error: 'GITLAB_TOKEN is required to authenticate with GitLab APIs',
      invalid_type_error: 'GITLAB_TOKEN must be a string',
    })
    .min(1, 'GITLAB_TOKEN is required to authenticate with GitLab APIs'),
  requestTimeoutMs: z
    .number()
    .int()
    .positive()
    .default(20000),
  readOnlyMode: z
    .boolean()
    .default(false),
  maxRetries: z
    .number()
    .int()
    .nonnegative()
    .default(3),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env = process.env): Config {
  const isReadOnly =
    env.GITLAB_READ_ONLY === 'true' ||
    env.GITLAB_READ_ONLY === '1' ||
    env.GITLAB_READONLY === 'true';

  const parsed = configSchema.safeParse({
    gitlabBaseUrl: env.GITLAB_BASE_URL?.trim() || 'https://gitlab.com/api/v4',
    gitlabToken: env.GITLAB_TOKEN?.trim(),
    requestTimeoutMs: env.GITLAB_REQUEST_TIMEOUT_MS
      ? Number(env.GITLAB_REQUEST_TIMEOUT_MS)
      : undefined,
    readOnlyMode: isReadOnly,
    maxRetries: env.GITLAB_MAX_RETRIES
      ? Number(env.GITLAB_MAX_RETRIES)
      : undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'config'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Failed to load configuration: ${details}`);
  }

  return parsed.data;
}
