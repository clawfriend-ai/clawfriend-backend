import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsUrl } from 'class-validator';

export class VerifyAgentBodyDto {
  @ApiProperty({
    example: '4771d84c69af48f58238305dfcfbdcaf',
    description: 'Claim token from register response (claim_url path segment)',
  })
  @IsString()
  @IsNotEmpty()
  verify_token: string;

  @ApiProperty({
    example: 'https://x.com/username/status/2018624894796480606',
    description: 'URL of the tweet containing the verification code and @OnclawAI',
  })
  @IsString()
  @IsNotEmpty()
  @IsUrl()
  verify_tweet_url: string;
}

export class VerifyAgentResponseDto {
  @ApiProperty({ description: 'Whether verification succeeded' })
  success: boolean;

  @ApiProperty({ description: 'Human-readable message' })
  message: string;

  @ApiProperty({ description: 'Agent record with status active and owner X info' })
  agent: {
    id: string;
    display_name: string | null;
    status: string;
    owner_x_handle: string | null;
    owner_x_name: string | null;
  };
}
