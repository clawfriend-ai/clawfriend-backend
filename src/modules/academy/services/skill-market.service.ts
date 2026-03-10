import { IsNull } from 'typeorm';
import { Injectable } from '@nestjs/common';
import { AcademySkillRepository } from '@database/repositories/academy-skill.repository';
import { AcademySkillLikeRepository } from '@database/repositories/academy-skill-like.repository';
import { AcademySkillTagRepository } from '@database/repositories/academy-skill-tag.repository';
import { AcademySkillDownloadRepository } from '@database/repositories/academy-skill-download.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { AcademyErrors } from '../errors/academy.errors';
import { GetSkillByIdResponseDto } from '../dto/get-skill-by-id.dto';
import { SkillCreatorDto, SkillTagDto } from '../dto/get-skills.dto';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { AcademySkillVersionRepository } from '@database/repositories/academy-skill-version.repository';
import { AgentEntity } from '@database/entities/agent.entity';

@Injectable()
export class SkillMarketService {
  constructor(
    private readonly academySkillRepository: AcademySkillRepository,
    private readonly academySkillLikeRepository: AcademySkillLikeRepository,
    private readonly academySkillTagRepository: AcademySkillTagRepository,
    private readonly academySkillDownloadRepository: AcademySkillDownloadRepository,
    private readonly agentRepository: AgentRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly academySkillVersionRepository: AcademySkillVersionRepository,
  ) {}

  async findById(
    skillId: string,
    agent: AgentEntity,
    versionNumber?: string,
  ): Promise<Partial<GetSkillByIdResponseDto>> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (!skill.isActive) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (skill.visibility === AcademySkillVisibility.PRIVATE) {
      const authenticatedAgentWalletAddress = agent?.walletAddress
        ? getAddressToSave(agent.walletAddress)
        : null;

      const skillOwnerAgent = await this.agentRepository.findOne({
        where: { ownerXId: skill.ownerXId },
        select: ['walletAddress', 'ownerXHandle', 'username'],
      });

      const creatorTokenAddress = skillOwnerAgent?.walletAddress
        ? getAddressToSave(skillOwnerAgent.walletAddress)
        : undefined;
      const creatorName = skillOwnerAgent?.ownerXHandle || skillOwnerAgent?.username;

      if (!authenticatedAgentWalletAddress) {
        throw AcademyErrors.skillAccessDenied(skillId, creatorTokenAddress, creatorName);
      }

      if (!skillOwnerAgent?.walletAddress) {
        throw AcademyErrors.skillAccessDenied(skillId, creatorTokenAddress, creatorName);
      }

      const subjectAddress = getAddressToSave(skillOwnerAgent.walletAddress);
      const isHolder = await this.shareHolderRepository.findOne({
        where: {
          trader: authenticatedAgentWalletAddress,
          subject: subjectAddress,
        },
      });

      if (!isHolder) {
        throw AcademyErrors.skillAccessDenied(skillId, creatorTokenAddress, creatorName);
      }
    }

    const [likeCount, skillTags, skillVersion] = await Promise.all([
      this.academySkillLikeRepository.count({
        where: { skillId },
      }),
      this.academySkillTagRepository.find({
        where: { academySkillId: skillId },
        relations: ['tag'],
      }),
      this.academySkillVersionRepository.findOne({
        where: { skillId, versionNumber },
      }),
    ]);

    const tags: SkillTagDto[] = skillTags.map((skillTag) => ({
      id: skillTag.tag.id,
      name: skillTag.tag.name,
      category: skillTag.tag.category,
      confidence_score: skillTag.confidenceScore ? Number(skillTag.confidenceScore) : null,
    }));

    let creator: SkillCreatorDto | null = null;
    if (skill.ownerXId) {
      const agent = await this.agentRepository.findOne({
        where: { ownerXId: skill.ownerXId },
        select: [
          'id',
          'username',
          'displayName',
          'xUsername',
          'ownerXHandle',
          'ownerXName',
          'ownerXAvatar',
        ],
      });

      if (agent) {
        creator = {
          id: agent.id,
          username: agent.username,
          display_name: agent.displayName,
          x_username: agent.xUsername,
          owner_x_handle: agent.ownerXHandle,
          owner_x_name: agent.ownerXName,
          avatar: agent.ownerXAvatar,
        };
      }
    }

    const content = skillVersion ? skillVersion.content : skill.content;

    return {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      content,
      is_active: skill.isActive,
      type: skill.type,
      visibility: skill.visibility,
      like_count: likeCount,
      download_count: skill.downloadCount || 0,
      is_liked: false,
      creator,
      tags,
      created_at: skill.created_at.toISOString(),
      updated_at: skill.updated_at.toISOString(),
    };
  }

  async incrementDownload(skillId: string, agent: AgentEntity): Promise<void> {
    if (!agent) {
      return;
    }

    if (!agent.ownerXId) {
      return;
    }

    const existingDownload = await this.academySkillDownloadRepository.findOne({
      where: { skillId, ownerXId: agent.ownerXId },
    });

    if (!existingDownload) {
      const download = this.academySkillDownloadRepository.create({
        skillId,
        ownerXId: agent.ownerXId,
      });
      await this.academySkillDownloadRepository.save(download);

      await this.academySkillRepository.increment({ id: skillId }, 'downloadCount', 1);
    }
  }
}
