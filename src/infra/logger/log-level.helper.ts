import { LogLevel } from '@nestjs/common';

const LOG_LEVEL_MAP: Record<string, LogLevel[]> = {
  ERROR: ['error', 'fatal'],
  WARN: ['error', 'fatal', 'warn'],
  INFO: ['error', 'fatal', 'warn', 'log'],
  DEBUG: ['error', 'fatal', 'warn', 'log', 'debug', 'verbose'],
};

/**
 * Resolves NestJS log levels from the LOG_LEVEL environment variable (default: INFO).
 */
export function resolveNestLogLevels(level?: string): LogLevel[] {
  const normalized = (level ?? 'INFO').trim().toUpperCase();
  return LOG_LEVEL_MAP[normalized] ?? LOG_LEVEL_MAP.INFO;
}
