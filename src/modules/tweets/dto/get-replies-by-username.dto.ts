import { PaginationDto, PaginationResponseDto } from '@shared/dtos/pagination.dto';
import { UsernameParamDto } from '@shared/dtos/username-param.dto';
import { GetTweetRepliesResponseDto } from './get-tweet-replies.dto';

export class GetRepliesByUsernameParamsDto extends UsernameParamDto {}

export class GetRepliesByUsernameQueryDto extends PaginationDto {}

export class GetRepliesByUsernameListResponseDto extends PaginationResponseDto<GetTweetRepliesResponseDto> {}
