/**
 * Duplicate handling strategy for buffered records
 */
export type DuplicateStrategy = 'latest_wins' | 'first_wins' | 'allow_all' | 'merge';

/**
 * Configuration for a typed write buffer
 * Each buffer has its own config - caller controls everything
 */
export interface BufferConfig<T = any> {
  /**
   * Unique buffer name - used for Redis keys
   * Example: 'events', 'markets', 'positions'
   */
  name: string;

  /**
   * Extract unique key from record for deduplication
   * Key is used as hash field name in Redis
   * Example: (event) => `${event.providerId}:${event.providerEventId}`
   */
  keyExtractor: (record: T) => string;

  /**
   * Duplicate handling strategy
   * - 'latest_wins': Latest record overwrites earlier (default)
   * - 'first_wins': First record kept, ignore later
   * - 'allow_all': No deduplication, uses Stream
   * - 'merge': Custom merge function
   */
  duplicateStrategy?: DuplicateStrategy;

  /**
   * Custom merge function when strategy = 'merge'
   * Called with existing and incoming record, returns merged result
   */
  mergeFn?: (existing: T, incoming: T) => T;

  /**
   * Max time before auto-flush (ms)
   * Default: 5000
   */
  maxWaitMs?: number;

  /**
   * Max records before auto-flush
   * Default: 1000
   */
  maxBatchSize?: number;

  /**
   * Is this buffer allowed to flush to DB?
   * Set to true ONLY on the designated flusher server
   * Default: false
   */
  isFlushEnabled?: boolean;

  /**
   * Auto-flush when threshold reached (only if isFlushEnabled)
   * Default: true
   */
  autoFlush?: boolean;

  /**
   * Callback when flush - business logic handles persist
   * This is where you implement your upsert/insert logic
   */
  onFlush: (records: T[]) => Promise<void>;
}

/**
 * Buffer statistics
 */
export interface BufferStats {
  /** Records in hash (deduplicated) */
  hash: number;
  /** Records in stream (non-deduplicated) */
  stream: number;
  /** Total records */
  total: number;
}

/**
 * Result of a flush operation
 */
export interface FlushResult {
  /** Number of records processed */
  processed: number;
  /** Duration in milliseconds */
  duration: number;
}

/**
 * Internal buffered record structure
 */
export interface BufferedRecord<T> {
  data: T;
  timestamp: number;
}
