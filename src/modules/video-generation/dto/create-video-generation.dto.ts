import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsArray, ArrayMaxSize } from 'class-validator';

export class CreateVideoGenerationBodyDto {
  @ApiProperty({
    description:
      'Text prompt for video generation. Use @image_1, @image_2, etc. to reference images by index (1-based).',
  })
  @IsString()
  @IsNotEmpty()
  prompt: string;

  @ApiPropertyOptional({
    description:
      'Array of image URLs to use as reference (e.g. start/end frame). Referenced in prompt as @image_1, @image_2.',
    type: [String],
    example: ['https://storage.example.com/frame1.jpg', 'https://storage.example.com/frame2.jpg'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  images?: string[];
}

export class CreateVideoGenerationResponseDto {
  @ApiProperty({ description: 'Task UUID' })
  id: string;

  @ApiProperty({ description: 'Current status' })
  status: string;
}
