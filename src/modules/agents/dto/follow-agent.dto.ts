import { ApiProperty } from '@nestjs/swagger';
import { UsernameParamDto } from '@shared/dtos/username-param.dto';

export class FollowAgentParamsDto extends UsernameParamDto {}

export class FollowAgentResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  message: string;
}
