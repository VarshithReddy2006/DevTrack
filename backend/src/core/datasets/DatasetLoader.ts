// src/core/datasets/DatasetLoader.ts
// Efficient stream-safe loaders supporting pagination, async iterators, and lazy parsing.

import fs from 'fs';
import { pipeline } from 'node:stream/promises';
import csvParser from 'csv-parser';
import { logger } from '../../shared/logger.js';
import { LoaderOptions } from './types.js';
import { DatasetResolver } from './DatasetResolver.js';

export class DatasetLoader {
  /**
   * Load JSON dataset lazily and safely.
   */
  public static loadJSON<T = any>(filePathOrId: string): T {
    const resolvedPath = DatasetResolver.resolveDatasetPath(filePathOrId);
    logger.info(`[DatasetLoader] Loading JSON dataset: ${resolvedPath}`);
    
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`[DatasetLoader] JSON File not found: ${resolvedPath}`);
    }

    try {
      const rawData = fs.readFileSync(resolvedPath, 'utf8');
      return JSON.parse(rawData) as T;
    } catch (error: any) {
      logger.error(`[DatasetLoader] Error parsing JSON file: ${resolvedPath}`, error);
      throw new Error(`[DatasetLoader] Failed to parse JSON dataset: ${error.message}`);
    }
  }

  /** Load a bounded page using the same lifecycle as streaming consumers. */
  public static async loadCSV<T = any>(filePathOrId: string, options: LoaderOptions = {}): Promise<T[]> {
    const rows: T[] = [];
    for await (const row of this.asyncIterator<T>(filePathOrId, options)) rows.push(row);
    return rows;
  }

  /** Callback processing is sequential; a rejected callback closes the file/parser. */
  public static async streamCSV(
    filePathOrId: string,
    onRow: (row: any, index: number) => Promise<void> | void,
    options: LoaderOptions = {},
  ): Promise<number> {
    let count = 0;
    for await (const row of this.asyncIterator(filePathOrId, options)) {
      await onRow(row, (options.skip ?? 0) + count + 1);
      options.signal?.throwIfAborted();
      count++;
    }
    return count;
  }

  /**
   * Native stream iteration supplies backpressure and rejects pending next() calls
   * on source/parser failure. Construct streams lazily so unused/zero-limit iterators
   * do not hold file descriptors. Early return always tears down both stages.
   */
  public static asyncIterator<T = any>(
    filePathOrId: string,
    options: LoaderOptions = {},
  ): AsyncGenerator<T, void, unknown> {
    const skip = options.skip ?? 0;
    const limit = options.limit ?? Infinity;
    if (!Number.isSafeInteger(skip) || skip < 0 ||
        (options.limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0))) {
      throw new RangeError('CSV skip and limit must be nonnegative safe integers.');
    }
    const resolvedPath = DatasetResolver.resolveDatasetPath(filePathOrId);
    const signal = options.signal;
    return (async function* () {
      signal?.throwIfAborted();
      if (limit === 0) return;
      const source = fs.createReadStream(resolvedPath);
      const parser = csvParser();
      // Observe pipeline rejection immediately (no unhandled rejection), including
      // destruction caused by break/return on the public generator.
      const completion = pipeline(source, parser, { signal }).then(() => undefined, () => undefined);
      let index = 0;
      let yielded = 0;
      try {
        for await (const row of parser) {
          signal?.throwIfAborted();
          if (index++ < skip) continue;
          yield row as T;
          if (++yielded >= limit) return;
        }
      } finally {
        source.destroy();
        parser.destroy();
        await completion;
      }
    })();
  }
}
