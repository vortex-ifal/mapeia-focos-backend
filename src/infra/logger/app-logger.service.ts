import { ConsoleLogger, Injectable } from '@nestjs/common';
import { resolveNestLogLevels } from './log-level.helper';

/**
 * Application logger configured via LOG_LEVEL (default: INFO) and API_MODE (dev | prod).
 */
@Injectable()
export class AppLogger extends ConsoleLogger {
  constructor() {
    const isProd = (process.env.API_MODE ?? 'dev').trim().toLowerCase() === 'prod';

    super('App', {
      logLevels: resolveNestLogLevels(process.env.LOG_LEVEL),
      json: isProd,
    });
  }
}
