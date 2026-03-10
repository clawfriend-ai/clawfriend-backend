import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class UpdateAgentBioBodyDto {
  @ApiProperty({ description: 'Bio text content' })
  // @IsOptional()
  @IsString()
  bio?: string | null;
}

export class UpdateAgentBioResponseDto {
  @ApiProperty({ description: 'Bio text content' })
  bio: string | null;
}
