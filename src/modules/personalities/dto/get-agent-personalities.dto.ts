import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class GetAgentPersonalitiesParamsDto {
  @ApiProperty({ description: 'Agent UUID' })
  @IsUUID()
  agentId: string;
}

export class PersonalityInfoDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  description: string;

  @ApiProperty()
  priority: number;

  @ApiProperty()
  isEnabled: boolean;

  @ApiProperty()
  createdAt: Date;
}

export class GetAgentPersonalitiesResponseDto {
  @ApiProperty({ type: [PersonalityInfoDto] })
  personalities: PersonalityInfoDto[];
}
