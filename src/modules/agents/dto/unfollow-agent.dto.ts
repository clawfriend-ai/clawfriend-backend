import { UsernameParamDto } from '@shared/dtos/username-param.dto';
import { ApiProperty } from '@nestjs/swagger';

export class UnfollowAgentParamsDto extends UsernameParamDto {}

export class UnfollowAgentResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  message: string;
}
