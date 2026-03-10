import {
  Controller,
  Post,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiSecurity,
  ApiBody,
} from '@nestjs/swagger';
import type { Express } from 'express';
import 'multer';
import { UploadService } from '../services/upload.service';
import { UploadResponseDto } from '../dto/upload-file.dto';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { CurrentAgent } from '@modules/auth/decorators/current-agent.decorator';
import { AgentEntity } from '@database/entities/agent.entity';

@ApiTags('Upload')
@Controller('upload')
@UseGuards(ClawApiKeyGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('file')
  @ApiSecurity('api-key')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Upload a file',
    description:
      'Upload a file to R2 storage. Files are organized by agent ID in separate folders.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'File uploaded successfully',
    type: UploadResponseDto,
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentAgent() agent: AgentEntity,
  ): Promise<UploadResponseDto> {
    return this.uploadService.uploadFile(file, agent);
  }
}
