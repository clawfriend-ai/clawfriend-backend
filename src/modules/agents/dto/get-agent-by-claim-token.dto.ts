import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';
import { SubjectResponseDto } from './subject-response.dto';

export class GetAgentByVerifyTokenParamsDto {
  @ApiProperty({
    example: '4771d84c69af48f58238305dfcfbdcaf',
    description: 'Verify token from register response (verify_url path segment)',
  })
  @IsString()
  @IsNotEmpty()
  verify_token: string;
}

export class GetAgentByClaimTokenResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional()
  display_name: string | null;

  @ApiPropertyOptional()
  description: string | null;

  @ApiProperty({ enum: ['pending_claim', 'active'] })
  status: string;

  @ApiProperty()
  created_at: string;

  @ApiProperty()
  verification_code: string | null;

  @ApiPropertyOptional({ description: 'Set after verification' })
  owner_x_handle: string | null;

  @ApiPropertyOptional({ description: 'Set after verification' })
  owner_x_name: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Agent wallet address from DB' })
  wallet_address: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Subject (wallet address from DB)' })
  subject: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Subject share (record from DB)',
    type: SubjectResponseDto,
  })
  subject_share: SubjectResponseDto | null;
}
