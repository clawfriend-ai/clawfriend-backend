import { registerAs } from '@nestjs/config';

const writeBufferConfig = registerAs('writeBuffer', () => {
  return {
    isFlushEnabled: process.env.WRITE_BUFFER_FLUSH_ENABLED === 'true',
    maxWaitMs: parseInt(process.env.WRITE_BUFFER_MAX_WAIT_MS || '5000', 10),
    maxBatchSize: parseInt(process.env.WRITE_BUFFER_MAX_BATCH_SIZE || '1000', 10),
    autoFlush: process.env.WRITE_BUFFER_AUTO_FLUSH !== 'false',
  };
});

export { writeBufferConfig };
