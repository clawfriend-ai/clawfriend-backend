import { S3Client } from '@aws-sdk/client-s3';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// R2 Configuration interface
export interface R2Config {
  endpoint: string;
  customDomain: string;
  region: string;
  credentials: {
    accessKeyId: string;
    secretAccessKey: string;
  };
  bucketName: string;
}

// Validate environment variables
function validateR2Config(): R2Config {
  return {
    endpoint: process.env.R2_ENDPOINT as string,
    customDomain: process.env.R2_CUSTOM_DOMAIN as string,
    region: 'auto',
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
    bucketName: process.env.R2_BUCKET_NAME as string,
  };
}

// Export R2 configuration
export const R2_CONFIG = validateR2Config();

// Initialize S3 client for R2
export const s3Client = new S3Client({
  endpoint: R2_CONFIG.endpoint,
  region: R2_CONFIG.region,
  credentials: R2_CONFIG.credentials,
});

// Export configuration constants
export const R2_CONSTANTS = {
  MAX_FILE_SIZE: 100 * 1024 * 1024, // 100MB (increased for videos)
  ALLOWED_FILE_TYPES: [
    // Images
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    // Audio
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/ogg',
    'audio/webm',
    'audio/aac',
    'audio/flac',
    'audio/x-m4a',
    // Video
    'video/mp4',
    'video/webm',
    'video/ogg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    // Other
    'application/pdf',
    'text/plain',
    'application/json',
  ],
  ALLOWED_FILE_EXTENSIONS: [
    // Images
    '.jpg',
    '.jpeg',
    '.png',
    '.gif',
    '.webp',
    '.svg',
    // Audio
    '.mp3',
    '.wav',
    '.ogg',
    '.webm',
    '.aac',
    '.flac',
    '.m4a',
    // Video
    '.mp4',
    '.webm',
    '.ogg',
    '.mov',
    '.avi',
    '.mkv',
    // Other
    '.pdf',
    '.txt',
    '.json',
  ],
} as const;

// Helper function to get content type based on file extension
export function getContentType(filePath: string): string {
  const ext = filePath.toLowerCase().split('.').pop();
  const contentTypes: Record<string, string> = {
    // Images
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    // Audio
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    webm: 'audio/webm',
    aac: 'audio/aac',
    flac: 'audio/flac',
    m4a: 'audio/x-m4a',
    // Video
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
    mkv: 'video/x-matroska',
    // Other
    pdf: 'application/pdf',
    txt: 'text/plain',
    json: 'application/json',
  };

  return contentTypes[ext || ''] || 'application/octet-stream';
}

// Helper function to validate file type
export function isValidFileType(filePath: string): boolean {
  const contentType = getContentType(filePath);
  return R2_CONSTANTS.ALLOWED_FILE_TYPES.includes(contentType as any);
}

// Helper function to validate file size
export function isValidFileSize(fileSize: number): boolean {
  return fileSize <= R2_CONSTANTS.MAX_FILE_SIZE;
}
