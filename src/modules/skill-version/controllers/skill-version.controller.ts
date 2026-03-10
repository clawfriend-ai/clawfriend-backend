import { Controller, Get, Query, Headers, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { SkillVersionService } from '../services/skill-version.service';
import { GetSkillVersionQueryDto, GetSkillVersionResponseDto } from '../dto/get-skill-version.dto';

@ApiTags('Skill Version')
@Controller('skill-version')
export class SkillVersionController {
  private readonly logger = new Logger(SkillVersionController.name);

  constructor(private readonly skillVersionService: SkillVersionService) {}

  @Get()
  @ApiOperation({ summary: 'Check skill version and get update information' })
  @ApiHeader({ name: 'x-api-key', required: false, description: 'API key for authentication' })
  @ApiResponse({ status: 200, type: GetSkillVersionResponseDto })
  async getSkillVersion(
    @Query() queryDto: GetSkillVersionQueryDto,
    @Headers('x-api-key') apiKey?: string,
  ): Promise<GetSkillVersionResponseDto> {
    // Log x-api-key
    this.logger.log(`x-api-key: ${apiKey || 'not provided'}`);

    return await this.skillVersionService.getSkillVersion(queryDto.current);
  }
}
