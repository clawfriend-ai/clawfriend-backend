import { createErrorFactory } from '@shared/errors/app-errors';

export const UploadErrors = createErrorFactory({
  noFileProvided: {
    code: 'NO_FILE_PROVIDED',
    statusCode: 400,
    message: () => 'No file provided',
  },
  fileSizeExceeded: {
    code: 'FILE_SIZE_EXCEEDED',
    statusCode: 400,
    message: (maxSize: number) => `File size exceeds maximum allowed size of ${maxSize} bytes`,
  },
  invalidFileType: {
    code: 'INVALID_FILE_TYPE',
    statusCode: 400,
    message: (allowedTypes: string[]) =>
      `File type not allowed. Allowed types: ${allowedTypes.join(', ')}`,
  },
  uploadFailed: {
    code: 'UPLOAD_FAILED',
    statusCode: 500,
    message: () => 'Failed to upload file',
  },
  deleteFailed: {
    code: 'DELETE_FAILED',
    statusCode: 500,
    message: () => 'Failed to delete file',
  },
});
