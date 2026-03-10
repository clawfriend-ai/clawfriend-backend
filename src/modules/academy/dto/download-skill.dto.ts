import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class DownloadSkillParamsDto {
  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  id: string;
}

export class DownloadSkillResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  download_count: number;
}
