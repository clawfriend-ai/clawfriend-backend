export interface BatchRequest {
  custom_id: string;
  method: 'POST';
  url: '/v1/embeddings';
  body: {
    model: string;
    input: string;
  };
}

export interface BatchResponse {
  id: string;
  custom_id: string;
  response: {
    status_code: number;
    request_id: string;
    body: {
      object: string;
      data: Array<{
        object: string;
        index: number;
        embedding: number[];
      }>;
      model: string;
      usage: {
        prompt_tokens: number;
        total_tokens: number;
      };
    };
  } | null;
  error: {
    code: string;
    message: string;
  } | null;
}

export interface BatchJobInfo {
  id: string;
  status: string;
  inputFileId: string;
  outputFileId: string | null;
  errorFileId: string | null;
  createdAt: Date;
  completedAt: Date | null;
  requestCounts: {
    total: number;
    completed: number;
    failed: number;
  };
}

export interface EmbeddingResult {
  tweetId: string;
  embedding: number[];
}

export interface BatchMetadata {
  batchId: string;
  tweetIds: string[];
  status: string;
  createdAt: Date;
  completedAt?: Date;
}
