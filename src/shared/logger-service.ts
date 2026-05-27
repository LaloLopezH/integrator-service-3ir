import { Injectable, LoggerService } from '@nestjs/common';
import * as winston from 'winston';
import 'winston-daily-rotate-file';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class LoggerAppService implements LoggerService {
  private readonly loggers: { [key: string]: winston.Logger } = {};

  constructor() {
    this.createLogger('return-process');
    this.createLogger('cyclecount-process');
  }

  private createLogger(context: string) {
    const logDir = path.join(process.cwd(), 'logs');
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    const transport = new winston.transports.DailyRotateFile({
      dirname: `${logDir}/${context}`,
      filename: `%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      maxSize: '5m', // Tamaño máximo por archivo
      maxFiles: '14d', // Mantener logs por 14 días
      zippedArchive: false, // Opcional: comprimir los archivos viejos
    });

    const logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.printf(({ timestamp, level, message }) => {
          return `${timestamp} [${level.toUpperCase()}]: ${message}`;
        }),
      ),
      transports: [transport, new winston.transports.Console()],
    });

    this.loggers[context] = logger;
  }

  log(message: string, context = 'return-process') {
    this.loggers[context]?.info(message);
  }

  error(message: string, context = 'return-process') {
    this.loggers[context]?.error(`${message}`);
  }

  warn(message: string, context = 'return-process') {
    this.loggers[context]?.warn(message);
  }

  debug(message: string, context = 'return-process') {
    this.loggers[context]?.debug(message);
  }

  verbose(message: string, context = 'return-process') {
    this.loggers[context]?.verbose(message);
  }
}