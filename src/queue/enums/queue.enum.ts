export enum EnumQueue {
  LAUNCH_TASK = 'launch-task',
  PROCESS_EMBEDDING_BATCH = 'process-embedding-batch',
  EVENTS = 'events',
  VIDEO_GENERATION_SUBMIT = 'video-generation-submit',
  VIDEO_GENERATION_FETCH = 'video-generation-fetch',
}

export enum EnumQueuePriority {
  HIGH = 1,
  MEDIUM = 5,
  LOW = 10,
}
