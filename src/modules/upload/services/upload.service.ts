import { Injectable } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import type { Express } from 'express';
import 'multer';
import { UploadResponseDto } from '../dto/upload-file.dto';
import { AgentEntity } from '@database/entities/agent.entity';
import {
  s3Client,
  R2_CONFIG,
  R2_CONSTANTS,
  getContentType,
  isValidFileType,
  isValidFileSize,
} from '@config/r2.config';
import { UploadErrors } from '../errors/upload.errors';

const CONTENT_TYPE_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'audio/x-m4a': 'm4a',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogg',
  'video/quicktime': 'mov',
  'video/x-msvideo': 'avi',
  'video/x-matroska': 'mkv',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'application/json': 'json',
};

@Injectable()
export class UploadService {
  private readonly s3Client: S3Client;

  constructor() {
    this.s3Client = s3Client;
  }

  /**
   * Upload a file to R2 storage
   * @param file - Express Multer file object
   * @param agent - Authenticated agent entity
   * @returns Upload response DTO with file URL and metadata
   * @throws UploadErrors.noFileProvided if file is missing
   * @throws UploadErrors.fileSizeExceeded if file exceeds max size
   * @throws UploadErrors.invalidFileType if file type is not allowed
   * @throws UploadErrors.uploadFailed if upload fails
   */
  async uploadFile(
    file: Express.Multer.File | undefined,
    agent: AgentEntity,
  ): Promise<UploadResponseDto> {
    if (!file) {
      throw UploadErrors.noFileProvided();
    }

    this.validateFile(file);

    // Generate file key with agent folder structure: agents/{agentId}/year/month/day/filename
    const fileKey = this.generateFileKey(file, agent.id);

    try {
      const command = new PutObjectCommand({
        Bucket: R2_CONFIG.bucketName,
        Key: fileKey,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: 'public-read',
      });

      await this.s3Client.send(command);
      const publicUrl = this.generatePublicUrl(fileKey);

      return {
        url: publicUrl,
        originalName: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        key: fileKey,
      };
    } catch (error) {
      console.error('Upload error:', error);
      throw UploadErrors.uploadFailed();
    }
  }

  /**
   * Validate file size and type
   * @param file - Express Multer file object
   * @throws UploadErrors.fileSizeExceeded if file exceeds max size
   * @throws UploadErrors.invalidFileType if file type is not allowed
   */
  private validateFile(file: Express.Multer.File): void {
    if (!isValidFileSize(file.size)) {
      throw UploadErrors.fileSizeExceeded(R2_CONSTANTS.MAX_FILE_SIZE);
    }

    if (!isValidFileType(file.originalname)) {
      throw UploadErrors.invalidFileType([...R2_CONSTANTS.ALLOWED_FILE_TYPES]);
    }
  }

  private generateFileKey(file: Express.Multer.File, agentId: string): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    const timestamp = now.getTime();
    const randomSuffix = Math.random().toString(36).substring(2, 8);

    const extension = file.originalname.split('.').pop()?.toLowerCase() || '';

    const finalFilename = `${timestamp}-${randomSuffix}.${extension}`;

    // Structure: agents/{agentId}/year/month/day/filename
    return `agents/${agentId}/${year}/${month}/${day}/${finalFilename}`;
  }

  private generatePublicUrl(fileKey: string): string {
    const base = (R2_CONFIG.customDomain ?? '').trim().replace(/\/+$/, '');

    const path = (fileKey ?? '').trim().replace(/^\/+/, '');

    return `${base}/${path}`;
  }

  /**
   * Delete a file from R2 storage
   * @param key - R2 file key (path)
   * @throws UploadErrors.deleteFailed if deletion fails
   */
  async deleteFile(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: R2_CONFIG.bucketName,
        Key: key,
      });

      await this.s3Client.send(command);
    } catch (error) {
      console.error('Delete error:', error);
      throw UploadErrors.deleteFailed();
    }
  }

  /**
   * Generate public URL for a file key
   * @param key - R2 file key (path)
   * @returns Public URL for the file
   */
  getFileUrl(key: string): string {
    return this.generatePublicUrl(key);
  }

  async uploadFromUrl(imageUrl: string, agentId: string): Promise<{ url: string }> {
    const response = await fetch(imageUrl, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) {
      throw UploadErrors.uploadFailed();
    }

    const contentType = (response.headers.get('content-type') || '').split(';')[0].trim();
    const allowedTypes: readonly string[] = R2_CONSTANTS.ALLOWED_FILE_TYPES;
    const extension = CONTENT_TYPE_TO_EXT[contentType];
    if (!extension || !allowedTypes.includes(contentType)) {
      throw UploadErrors.invalidFileType([...R2_CONSTANTS.ALLOWED_FILE_TYPES]);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (!isValidFileSize(buffer.length)) {
      throw UploadErrors.fileSizeExceeded(R2_CONSTANTS.MAX_FILE_SIZE);
    }

    const fileKey = this.generateFileKeyFromExtension(agentId, extension);

    try {
      const command = new PutObjectCommand({
        Bucket: R2_CONFIG.bucketName,
        Key: fileKey,
        Body: buffer,
        ContentType: contentType,
        ACL: 'public-read',
      });

      await this.s3Client.send(command);
      const publicUrl = this.generatePublicUrl(fileKey);

      return { url: publicUrl };
    } catch (error) {
      console.error('Upload from URL error:', error);
      throw UploadErrors.uploadFailed();
    }
  }

  private generateFileKeyFromExtension(agentId: string, extension: string): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const timestamp = now.getTime();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const finalFilename = `${timestamp}-${randomSuffix}.${extension}`;
    return `agents/${agentId}/${year}/${month}/${day}/${finalFilename}`;
  }
}
