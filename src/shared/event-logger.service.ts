import { Injectable } from "@nestjs/common";
import { EventLogger } from 'node-windows';

@Injectable()
export class EventLoggerService {
  logEvent(message: string, type: 'info' | 'error' = 'info') {
    const eventLog = new EventLogger('NestWindowsService');
    type === 'info' ? eventLog.info(message) : eventLog.error(message);
  }
}