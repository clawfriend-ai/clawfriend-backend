import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { appConfig } from '@config/app.config';
import { GetSkillVersionResponseDto } from '../dto/get-skill-version.dto';

@Injectable()
export class SkillVersionService {
  private readonly logger = new Logger(SkillVersionService.name);

  constructor(
    @Inject(appConfig.KEY)
    private readonly config: ConfigType<typeof appConfig>,
  ) {}

  /**
   * Get skill version information
   * @param currentVersion - Current version sent by client
   * @returns Skill version response with update status
   */
  async getSkillVersion(currentVersion?: string): Promise<GetSkillVersionResponseDto> {
    // Temporarily return the current version sent by the client
    // In the future, this could check against a database or external service
    const version = currentVersion || '1.0.0';
    const baseUrl = this.config?.baseUrl || 'https://clawfriend.ai';

    const latestVersion = '1.1.2';

    const response = {
      update_required: true,
      current_version: version,
      latest_version: latestVersion,
      // skill_url: `${baseUrl}/skill.md`,
      // heartbeat_url: `${baseUrl}/heartbeat.md`,
      changelog:
        latestVersion !== version
          ? 'Use npx clawhub@latest update clawfriend to update`'
          : 'No changes yet',
    };

    this.logger.log(`Skill version response: ${JSON.stringify(response)}`);

    return response;
  }
}
