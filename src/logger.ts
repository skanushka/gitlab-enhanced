type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: unknown;
}

const levelOrder: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function formatMessage(level: LogLevel, message: string, context?: LogContext) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    context,
  };

  return JSON.stringify(payload);
}

export class Logger {
  constructor(private readonly level: LogLevel = 'info') {}

  private shouldLog(level: LogLevel) {
    return levelOrder[level] >= levelOrder[this.level];
  }

  debug(message: string, context?: LogContext) {
    if (this.shouldLog('debug')) {
      console.error(formatMessage('debug', message, context));
    }
  }

  info(message: string, context?: LogContext) {
    if (this.shouldLog('info')) {
      console.error(formatMessage('info', message, context));
    }
  }

  warn(message: string, context?: LogContext) {
    if (this.shouldLog('warn')) {
      console.warn(formatMessage('warn', message, context));
    }
  }

  error(message: string, context?: LogContext) {
    if (this.shouldLog('error')) {
      console.error(formatMessage('error', message, context));
    }
  }
}

export const logger = new Logger((process.env.LOG_LEVEL as LogLevel) ?? 'info');
