// src/infrastructure/queues/WorkerFactory.ts — MongoDB-backed worker factory (zero Redis/BullMQ).
import { MongoWorker, type Job, type WorkerOptions } from '../../shared/mongo/jobQueue.js';
import { logger } from '../../shared/logger.js';
import { ErrorClassifier, NonRetryableError, RetryableError } from './ErrorClassifier.js';
import { DeadLetterHandler } from './DeadLetterHandler.js';
import { attachWorkerDlq } from '../../shared/jobs/dlq.service.js';

export class WorkerFactory {
  static createWorker<T>(
    queueName: string,
    processor: (job: Job<T>) => Promise<any>,
    options?: Partial<WorkerOptions> & { jobTimeoutMs?: number | null }
  ): MongoWorker<T> {
    const { jobTimeoutMs = 5 * 60 * 1000, ...workerOptions } = options ?? {};
    const worker = new MongoWorker<T>(
      queueName,
      async (job: Job<T>) => {
        const jobId = job.id || 'unknown';
        logger.info(`[Worker:${queueName}] Started Job ${jobId}`);
        try {
          let timer: ReturnType<typeof setTimeout> | undefined;
          try {
            const processing = processor(job);
            const result =
              jobTimeoutMs === null
                ? await processing
                : await Promise.race([
                    processing,
                    new Promise((_, reject) => {
                      timer = setTimeout(
                        () => reject(new RetryableError(`Job execution timed out after ${jobTimeoutMs / 60_000} minutes`)),
                        jobTimeoutMs
                      );
                    }),
                  ]);
            logger.info(`[Worker:${queueName}] Completed Job ${jobId}`);
            return result;
          } finally {
            clearTimeout(timer);
          }
        } catch (error) {
          logger.error(`[Worker:${queueName}] Failed Job ${jobId} on attempt ${job.attemptsMade + 1}`, error);
          const classifiedError = ErrorClassifier.classify(error);

          if (classifiedError instanceof NonRetryableError) {
            logger.warn(`[Worker:${queueName}] Job ${jobId} encountered NonRetryableError. Discarding to DLQ.`);
            await DeadLetterHandler.handlePermanentFailure(queueName, `Worker:${queueName}`, job, classifiedError);
            job.discard();
            throw classifiedError;
          }

          if (job.attemptsMade >= (job.opts.attempts || 1) - 1) {
            logger.error(`[Worker:${queueName}] Job ${jobId} exhausted all retries. Moving to DLQ.`);
            await DeadLetterHandler.handlePermanentFailure(queueName, `Worker:${queueName}`, job, classifiedError);
            throw classifiedError;
          }

          throw classifiedError;
        }
      },
      {
        concurrency: workerOptions.concurrency || 3,
        ...workerOptions,
      }
    );

    attachWorkerDlq(worker, queueName);

    worker.on('stalled', (jobId) => {
      logger.warn(`[Worker:${queueName}] Job ${jobId} stalled. Recovery workflow initiated.`);
    });

    worker.on('error', (err) => {
      logger.error(`[Worker:${queueName}] Internal Worker Error`, err);
    });

    logger.info(`[WorkerFactory] Spawned MongoDB worker for queue: ${queueName}`);
    return worker;
  }
}
