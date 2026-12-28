import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { stopTracing } from './tracing.js';

/** Runs once the last requests have finished, so that they are included. */
@Injectable()
export class TracingShutdown implements OnApplicationShutdown {
  onApplicationShutdown() {
    return stopTracing();
  }
}
