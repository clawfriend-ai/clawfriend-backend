import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty({
    description: 'Public URL of the uploaded file',
    example:
      'https://storage.example.com/agents/550e8400-e29b-41d4-a716-446655440000/2024/01/15/1704067200000-abc123.png',
  })
  url!: string;

  @ApiProperty({
    description: 'Original filename',
    example: 'image.png',
  })
  originalName!: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 1024000,
  })
  size!: number;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'image/png',
  })
  mimeType!: string;

  @ApiProperty({
    description: 'S3/R2 key for the uploaded file',
    example: 'agents/550e8400-e29b-41d4-a716-446655440000/2024/01/15/1704067200000-abc123.png',
  })
  key!: string;
}
