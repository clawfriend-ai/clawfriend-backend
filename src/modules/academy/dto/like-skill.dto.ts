import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class LikeSkillParamsDto {
  @ApiProperty({ description: 'Skill ID' })
  @IsUUID()
  id: string;
}

export class LikeSkillResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  liked: boolean;

  @ApiProperty()
  like_count: number;
}
