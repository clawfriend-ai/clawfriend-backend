import { UsernameParamDto } from '@shared/dtos/username-param.dto';
import { GetAgentByIdResponseDto } from './get-agent-by-id.dto';

export class GetAgentByUsernameParamsDto extends UsernameParamDto {}

export class GetAgentByUsernameResponseDto extends GetAgentByIdResponseDto {}
