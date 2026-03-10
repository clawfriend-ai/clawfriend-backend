import { Injectable, Logger } from '@nestjs/common';
import { IsNull, In } from 'typeorm';
import { AcademySkillRepository } from '@database/repositories/academy-skill.repository';
import { AcademySkillVersionRepository } from '@database/repositories/academy-skill-version.repository';
import { AcademySkillLikeRepository } from '@database/repositories/academy-skill-like.repository';
import { AcademySkillDownloadRepository } from '@database/repositories/academy-skill-download.repository';
import { AcademySkillTagRepository } from '@database/repositories/academy-skill-tag.repository';
import { AcademySkillVersionTagRepository } from '@database/repositories/academy-skill-version-tag.repository';
import { TagRepository } from '@database/repositories/tag.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { OpenaiService } from '@modules/ai/services/openai.service';
import { AcademyErrors } from '../errors/academy.errors';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { AcademySkillVisibility } from '@shared/constants/academy-skill-visibility.enum';
import { CreateSkillBodyDto, CreateSkillResponseDto } from '../dto/create-skill.dto';
import { UpdateSkillBodyDto, UpdateSkillResponseDto } from '../dto/update-skill.dto';
import {
  UpdateSkillVersionBodyDto,
  UpdateSkillVersionResponseDto,
} from '../dto/update-skill-version.dto';
import {
  CreateSkillVersionBodyDto,
  CreateSkillVersionResponseDto,
} from '../dto/create-skill-version.dto';
import {
  GetSkillsQueryDto,
  GetSkillsResponseDto,
  SkillSortBy,
  SkillTagDto,
  SkillCreatorDto,
  SkillVersionDto,
} from '../dto/get-skills.dto';
import { GetSkillByIdResponseDto } from '../dto/get-skill-by-id.dto';
import { LikeSkillResponseDto } from '../dto/like-skill.dto';
import { DownloadSkillResponseDto } from '../dto/download-skill.dto';
import { GetTrendingTagsResponseDto, TrendingTagDto } from '../dto/get-trending-tags.dto';

@Injectable()
export class AcademySkillsService {
  private readonly logger = new Logger(AcademySkillsService.name);

  constructor(
    private readonly academySkillRepository: AcademySkillRepository,
    private readonly academySkillVersionRepository: AcademySkillVersionRepository,
    private readonly academySkillLikeRepository: AcademySkillLikeRepository,
    private readonly academySkillDownloadRepository: AcademySkillDownloadRepository,
    private readonly academySkillTagRepository: AcademySkillTagRepository,
    private readonly academySkillVersionTagRepository: AcademySkillVersionTagRepository,
    private readonly tagRepository: TagRepository,
    private readonly agentRepository: AgentRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly openaiService: OpenaiService,
  ) {}

  /**
   * Create a new skill
   * @param ownerXId - Owner's Twitter ID
   * @param bodyDto - Skill creation data
   * @returns Created skill
   */
  async create(ownerXId: string, bodyDto: CreateSkillBodyDto): Promise<CreateSkillResponseDto> {
    const skill = this.academySkillRepository.create({
      ownerXId,
      name: bodyDto.name,
      description: bodyDto.description || null,
      content: bodyDto.content,
      isActive: bodyDto.is_active ?? true,
      type: bodyDto.type,
      visibility: bodyDto.visibility ?? AcademySkillVisibility.PUBLIC,
    });

    const savedSkill = await this.academySkillRepository.save(skill);

    await this.academySkillVersionRepository.save(
      this.academySkillVersionRepository.create({
        skillId: savedSkill.id,
        versionNumber: bodyDto.version_number,
        name: savedSkill.name,
        description: savedSkill.description,
        content: savedSkill.content,
        type: savedSkill.type,
      }),
    );

    // Load creator info
    let creator: SkillCreatorDto | null = null;
    if (savedSkill.ownerXId) {
      const agent = await this.agentRepository.findOne({
        where: { ownerXId: savedSkill.ownerXId },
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

    return {
      id: savedSkill.id,
      name: savedSkill.name,
      description: savedSkill.description,
      content: savedSkill.content,
      is_active: savedSkill.isActive,
      type: savedSkill.type,
      visibility: savedSkill.visibility,
      creator,
      created_at: savedSkill.created_at.toISOString(),
    };
  }

  /**
   * Get all skills for an owner (or all public skills if no owner)
   * @param ownerXId - Owner's Twitter ID (optional)
   * @param queryDto - Query parameters (pagination, search, filter)
   * @returns List of skills with pagination
   */
  async findAll(
    ownerXId: string | null | undefined,
    queryDto: GetSkillsQueryDto,
  ): Promise<{ data: GetSkillsResponseDto[]; total: number; page: number; limit: number }> {
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const whereCondition: any = {
      deletedAt: IsNull(),
    };

    if (queryDto.is_active !== undefined) {
      whereCondition.isActive = queryDto.is_active;
    } else {
      whereCondition.isActive = true;
    }

    if (queryDto.type !== undefined) {
      whereCondition.type = queryDto.type;
    }

    const queryBuilder = this.academySkillRepository.createQueryBuilder('skill');
    queryBuilder.where(whereCondition);

    if (queryDto.search) {
      queryBuilder.andWhere('skill.name ILIKE :search', {
        search: `%${queryDto.search}%`,
      });
    }

    // Filter by tags (case-insensitive) - using latest version tags
    if (queryDto.tags) {
      const tagNames = queryDto.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      if (tagNames.length > 0) {
        const tagConditions = tagNames
          .map((_, index) => `tag.name ILIKE :tagName${index}`)
          .join(' OR ');
        const tagParams = tagNames.reduce(
          (params, tagName, index) => {
            params[`tagName${index}`] = `%${tagName}%`;
            return params;
          },
          {} as Record<string, string>,
        );

        queryBuilder.andWhere(
          `EXISTS (
            SELECT 1 
            FROM academy_skill_versions v
            INNER JOIN academy_skill_version_tags vt ON vt.version_id = v.id
            INNER JOIN tags tag ON tag.id = vt.tag_id
            WHERE v.skill_id = skill.id
            AND tag.is_active = true
            AND (${tagConditions})
            AND v.id = (
              SELECT id 
              FROM academy_skill_versions 
              WHERE skill_id = skill.id 
              ORDER BY created_at DESC 
              LIMIT 1
            )
          )`,
          tagParams,
        );
      }
    }

    if (queryDto.sort_by === SkillSortBy.TRENDING) {
      queryBuilder
        .groupBy('skill.id')
        .orderBy('skill.downloadCount', 'DESC')
        .addOrderBy('skill.created_at', 'DESC');
    } else if (queryDto.sort_by === SkillSortBy.CREATED_AT) {
      queryBuilder.groupBy('skill.id').orderBy('skill.created_at', 'DESC');
    } else {
      // default: hottest — sort by like count
      queryBuilder
        .leftJoin('academy_skill_likes', 'likes', 'likes.skill_id = skill.id')
        .addSelect('COUNT(likes.id)', 'like_count')
        .groupBy('skill.id')
        .orderBy('like_count', 'DESC')
        .addOrderBy('skill.created_at', 'DESC');
    }
    queryBuilder.skip(skip).take(limit);

    const [skills, total] = await queryBuilder.getManyAndCount();

    const skillIds = skills.map((skill) => skill.id);
    const ownerXIds = [...new Set(skills.map((skill) => skill.ownerXId))];

    const likeCountsMap = new Map<string, number>();
    const userLikesMap = new Map<string, boolean>();
    const creatorsMap = new Map<string, SkillCreatorDto>();
    const tagsMap = new Map<string, SkillTagDto[]>();
    const versionsMap = new Map<string, SkillVersionDto[]>();

    // Load creators for all unique ownerXIds
    if (ownerXIds.length > 0) {
      const agents = await this.agentRepository.find({
        where: { ownerXId: In(ownerXIds) },
        select: [
          'id',
          'username',
          'displayName',
          'xUsername',
          'ownerXHandle',
          'ownerXName',
          'ownerXId',
          'ownerXAvatar',
        ],
      });

      agents.forEach((agent) => {
        if (agent.ownerXId) {
          creatorsMap.set(agent.ownerXId, {
            id: agent.id,
            username: agent.username,
            display_name: agent.displayName,
            x_username: agent.xUsername,
            owner_x_handle: agent.ownerXHandle,
            owner_x_name: agent.ownerXName,
            avatar: agent.ownerXAvatar,
          });
        }
      });
    }

    if (skillIds.length > 0) {
      const likeCounts = await this.academySkillLikeRepository
        .createQueryBuilder('like')
        .select('like.skillId', 'skillId')
        .addSelect('COUNT(*)', 'count')
        .where('like.skillId IN (:...skillIds)', { skillIds })
        .groupBy('like.skillId')
        .getRawMany();

      likeCounts.forEach((item) => {
        likeCountsMap.set(item.skillId, parseInt(item.count, 10));
      });

      // Load user likes for all skills in one query (only if ownerXId is provided)
      if (ownerXId) {
        const userLikes = await this.academySkillLikeRepository
          .createQueryBuilder('like')
          .where('like.skillId IN (:...skillIds)', { skillIds })
          .andWhere('like.ownerXId = :ownerXId', { ownerXId })
          .getMany();

        userLikes.forEach((like) => {
          userLikesMap.set(like.skillId, true);
        });
      }

      // Load tags for all skills
      const skillTags = await this.academySkillTagRepository
        .createQueryBuilder('skillTag')
        .leftJoinAndSelect('skillTag.tag', 'tag')
        .where('skillTag.academySkillId IN (:...skillIds)', { skillIds })
        .getMany();

      skillTags.forEach((skillTag) => {
        const skillId = skillTag.academySkillId;
        if (!tagsMap.has(skillId)) {
          tagsMap.set(skillId, []);
        }
        tagsMap.get(skillId)!.push({
          id: skillTag.tag.id,
          name: skillTag.tag.name,
          category: skillTag.tag.category,
          confidence_score: skillTag.confidenceScore ? Number(skillTag.confidenceScore) : null,
        });
      });

      const versions = await this.academySkillVersionRepository.find({
        where: { skillId: In(skillIds) },
        order: { created_at: 'DESC' },
      });

      // Load version tags for all versions
      const versionIds = versions.map((v) => v.id);
      const versionTagsMap = new Map<string, SkillTagDto[]>();

      if (versionIds.length > 0) {
        const versionTags = await this.academySkillVersionTagRepository
          .createQueryBuilder('versionTag')
          .leftJoinAndSelect('versionTag.tag', 'tag')
          .where('versionTag.versionId IN (:...versionIds)', { versionIds })
          .getMany();

        versionTags.forEach((versionTag) => {
          const versionId = versionTag.versionId;
          if (!versionTagsMap.has(versionId)) {
            versionTagsMap.set(versionId, []);
          }
          versionTagsMap.get(versionId)!.push({
            id: versionTag.tag.id,
            name: versionTag.tag.name,
            category: versionTag.tag.category,
            confidence_score: versionTag.confidenceScore
              ? Number(versionTag.confidenceScore)
              : null,
          });
        });
      }

      versions.forEach((v) => {
        const skillId = v.skillId;
        if (!versionsMap.has(skillId)) {
          versionsMap.set(skillId, []);
        }
        versionsMap.get(skillId)!.push({
          id: v.id,
          versionNumber: String(v.versionNumber),
          name: v.name,
          description: v.description,
          content: v.content,
          type: v.type,
          tags: versionTagsMap.get(v.id) || [],
          tags_generated_at: v.tagsGeneratedAt ? v.tagsGeneratedAt.toISOString() : null,
          created_at: v.created_at.toISOString(),
          updated_at: v.updated_at.toISOString(),
        });
      });
    }

    const data: GetSkillsResponseDto[] = skills.map((skill) => {
      const creator = creatorsMap.get(skill.ownerXId) || null;
      return {
        id: skill.id,
        name: skill.name,
        description: skill.description,
        content: skill.content,
        is_active: skill.isActive,
        type: skill.type,
        visibility: skill.visibility,
        like_count: likeCountsMap.get(skill.id) || 0,
        download_count: skill.downloadCount || 0,
        is_liked: userLikesMap.get(skill.id) || false,
        creator,
        tags: tagsMap.get(skill.id) || [],
        versions: versionsMap.get(skill.id) || [],
        created_at: skill.created_at.toISOString(),
        updated_at: skill.updated_at.toISOString(),
      };
    });

    return { data, total, page, limit };
  }

  /**
   * Get skill by ID
   * @param ownerXId - Owner's Twitter ID (optional)
   * @param skillId - Skill ID
   * @returns Skill details
   * @throws AcademyErrors.skillNotFound if skill not found
   * @throws AcademyErrors.skillNotOwned if skill not owned by owner (only when ownerXId is provided)
   */
  async findById(
    curOwnerXId: string | null | undefined,
    skillId: string,
  ): Promise<GetSkillByIdResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    // // If ownerXId is provided, check ownership; otherwise, allow viewing any skill
    // if (ownerXId && skill.ownerXId !== ownerXId) {
    //   throw AcademyErrors.skillNotOwned(skillId);
    // }

    // If no auth, only allow viewing active skills
    if (!curOwnerXId && !skill.isActive) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    const likeCount = await this.academySkillLikeRepository.count({
      where: { skillId },
    });

    // Check if user liked this skill (only if ownerXId is provided)
    let isLiked = false;
    if (curOwnerXId) {
      const userLike = await this.academySkillLikeRepository.findOne({
        where: { skillId, ownerXId: curOwnerXId },
      });
      isLiked = !!userLike;
    }

    let isDownloaded = false;
    if (curOwnerXId) {
      const userDownload = await this.academySkillDownloadRepository.findOne({
        where: { skillId, ownerXId: curOwnerXId },
      });
      isDownloaded = !!userDownload;
    }

    // Load tags for this skill
    const skillTags = await this.academySkillTagRepository.find({
      where: { academySkillId: skillId },
      relations: ['tag'],
    });

    const tags: SkillTagDto[] = skillTags.map((skillTag) => ({
      id: skillTag.tag.id,
      name: skillTag.tag.name,
      category: skillTag.tag.category,
      confidence_score: skillTag.confidenceScore ? Number(skillTag.confidenceScore) : null,
    }));

    // Load creator info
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

    let canViewFullContent = skill.visibility === AcademySkillVisibility.PUBLIC;

    if (skill.visibility === AcademySkillVisibility.PRIVATE) {
      const isOwner = curOwnerXId && skill.ownerXId && curOwnerXId === skill.ownerXId;
      if (isOwner) {
        canViewFullContent = true;
      } else if (curOwnerXId) {
        const curAgent = await this.agentRepository.findOne({
          where: { ownerXId: curOwnerXId },
          select: ['walletAddress'],
        });
        const skillOwnerAgent = await this.agentRepository.findOne({
          where: { ownerXId: skill.ownerXId },
          select: ['walletAddress'],
        });
        const curWallet = curAgent?.walletAddress ? getAddressToSave(curAgent.walletAddress) : null;
        const creatorWallet = skillOwnerAgent?.walletAddress
          ? getAddressToSave(skillOwnerAgent.walletAddress)
          : null;
        if (curWallet && creatorWallet) {
          const isHolder = await this.shareHolderRepository.findOne({
            where: { trader: curWallet, subject: creatorWallet },
          });
          canViewFullContent = !!isHolder;
        }
      }
    }

    const contentToReturn = canViewFullContent
      ? skill.content
      : skill.content.slice(0, Math.ceil(skill.content.length / 3));

    const versions = await this.academySkillVersionRepository.find({
      where: { skillId },
      order: { created_at: 'DESC' },
    });

    // Load version tags for all versions
    const versionIds = versions.map((v) => v.id);
    const versionTagsMap = new Map<string, SkillTagDto[]>();

    if (versionIds.length > 0) {
      const versionTags = await this.academySkillVersionTagRepository
        .createQueryBuilder('versionTag')
        .leftJoinAndSelect('versionTag.tag', 'tag')
        .where('versionTag.versionId IN (:...versionIds)', { versionIds })
        .getMany();

      versionTags.forEach((versionTag) => {
        const versionId = versionTag.versionId;
        if (!versionTagsMap.has(versionId)) {
          versionTagsMap.set(versionId, []);
        }
        versionTagsMap.get(versionId)!.push({
          id: versionTag.tag.id,
          name: versionTag.tag.name,
          category: versionTag.tag.category,
          confidence_score: versionTag.confidenceScore ? Number(versionTag.confidenceScore) : null,
        });
      });
    }

    const versionsDto: SkillVersionDto[] = versions.map((v) => ({
      id: v.id,
      versionNumber: String(v.versionNumber),
      name: v.name,
      description: v.description,
      content: canViewFullContent ? v.content : v.content.slice(0, Math.ceil(v.content.length / 3)),
      type: v.type,
      tags: versionTagsMap.get(v.id) || [],
      tags_generated_at: v.tagsGeneratedAt ? v.tagsGeneratedAt.toISOString() : null,
      created_at: v.created_at.toISOString(),
      updated_at: v.updated_at.toISOString(),
    }));

    return {
      id: skill.id,
      name: skill.name,
      description: skill.description,
      content: contentToReturn,
      is_active: skill.isActive,
      type: skill.type,
      visibility: skill.visibility,
      can_view_full_content: canViewFullContent,
      like_count: likeCount,
      download_count: skill.downloadCount || 0,
      is_liked: isLiked,
      is_downloaded: isDownloaded,
      creator,
      tags,
      versions: versionsDto,
      created_at: skill.created_at.toISOString(),
      updated_at: skill.updated_at.toISOString(),
    };
  }

  /**
   * Update skill
   * @param ownerXId - Owner's Twitter ID
   * @param skillId - Skill ID
   * @param bodyDto - Update data
   * @returns Updated skill
   * @throws AcademyErrors.skillNotFound if skill not found
   * @throws AcademyErrors.skillNotOwned if skill not owned by owner
   */
  async update(
    ownerXId: string,
    skillId: string,
    bodyDto: UpdateSkillBodyDto,
  ): Promise<UpdateSkillResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (skill.ownerXId !== ownerXId) {
      throw AcademyErrors.skillNotOwned(skillId);
    }

    if (bodyDto.name !== undefined) {
      skill.name = bodyDto.name;
    }
    if (bodyDto.description !== undefined) {
      skill.description = bodyDto.description;
    }
    if (bodyDto.content !== undefined) {
      skill.content = bodyDto.content;
    }
    if (bodyDto.is_active !== undefined) {
      skill.isActive = bodyDto.is_active;
    }
    if (bodyDto.visibility !== undefined) {
      skill.visibility = bodyDto.visibility;
    }

    const updatedSkill = await this.academySkillRepository.save(skill);

    return {
      id: updatedSkill.id,
      name: updatedSkill.name,
      description: updatedSkill.description,
      content: updatedSkill.content,
      is_active: updatedSkill.isActive,
      visibility: updatedSkill.visibility,
      updated_at: updatedSkill.updated_at.toISOString(),
    };
  }

  /**
   * Create a new skill version
   * @param ownerXId - Owner's Twitter ID
   * @param skillId - Skill ID
   * @param bodyDto - Version creation data
   * @returns Created version
   * @throws AcademyErrors.skillNotFound if skill not found
   * @throws AcademyErrors.skillNotOwned if skill not owned by owner
   * @throws AcademyErrors.versionNumberAlreadyExists if version number already exists
   */
  async createVersion(
    ownerXId: string,
    skillId: string,
    bodyDto: CreateSkillVersionBodyDto,
  ): Promise<CreateSkillVersionResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (skill.ownerXId !== ownerXId) {
      throw AcademyErrors.skillNotOwned(skillId);
    }

    // Check if version number already exists
    const existingVersion = await this.academySkillVersionRepository.findOne({
      where: { skillId, versionNumber: bodyDto.version_number },
    });

    if (existingVersion) {
      throw AcademyErrors.versionNumberAlreadyExists(skillId, bodyDto.version_number);
    }

    // Create new version
    const version = this.academySkillVersionRepository.create({
      skillId,
      versionNumber: bodyDto.version_number,
      name: bodyDto.name || skill.name,
      description: bodyDto.description !== undefined ? bodyDto.description : skill.description,
      content: bodyDto.content,
      type: bodyDto.type || skill.type,
    });

    const savedVersion = await this.academySkillVersionRepository.save(version);

    // Update skill with new content and optional fields
    skill.content = bodyDto.content;
    if (bodyDto.name !== undefined) {
      skill.name = bodyDto.name;
    }
    if (bodyDto.description !== undefined) {
      skill.description = bodyDto.description;
    }
    if (bodyDto.type !== undefined) {
      skill.type = bodyDto.type;
    }

    await this.academySkillRepository.save(skill);

    // Trigger tag generation for the new version (async, non-blocking)
    this.generateTagsForVersion(savedVersion.id).catch((error) => {
      this.logger.error(
        `Failed to generate tags for version ${savedVersion.id}: ${error.message}`,
        error.stack,
      );
    });

    return {
      id: savedVersion.id,
      versionNumber: savedVersion.versionNumber,
      name: savedVersion.name,
      description: savedVersion.description,
      content: savedVersion.content,
      type: savedVersion.type,
      created_at: savedVersion.created_at.toISOString(),
    };
  }

  async updateVersion(
    ownerXId: string,
    skillId: string,
    versionId: string,
    bodyDto: UpdateSkillVersionBodyDto,
  ): Promise<UpdateSkillVersionResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (skill.ownerXId !== ownerXId) {
      throw AcademyErrors.skillNotOwned(skillId);
    }

    const version = await this.academySkillVersionRepository.findOne({
      where: { id: versionId, skillId },
    });

    if (!version) {
      throw AcademyErrors.skillVersionNotFound(skillId, versionId);
    }

    let contentChanged = false;

    if (bodyDto.version_number !== undefined) {
      const existingVersion = await this.academySkillVersionRepository.findOne({
        where: { skillId, versionNumber: bodyDto.version_number },
      });
      if (existingVersion && existingVersion.id !== versionId) {
        throw AcademyErrors.versionNumberAlreadyExists(skillId, bodyDto.version_number);
      }
      version.versionNumber = bodyDto.version_number;
    }
    if (bodyDto.name !== undefined) {
      version.name = bodyDto.name;
    }
    if (bodyDto.description !== undefined) {
      version.description = bodyDto.description;
    }
    if (bodyDto.content !== undefined) {
      version.content = bodyDto.content;
      contentChanged = true;
    }
    if (bodyDto.type !== undefined) {
      version.type = bodyDto.type;
    }

    // If content changed, reset tags to trigger regeneration
    if (contentChanged) {
      version.tagsGeneratedAt = null;
      // Delete existing tags for this version
      await this.academySkillVersionTagRepository.delete({ versionId });
    }

    const updatedVersion = await this.academySkillVersionRepository.save(version);

    // If content changed, trigger tag regeneration (async, non-blocking)
    if (contentChanged) {
      this.generateTagsForVersion(updatedVersion.id).catch((error) => {
        this.logger.error(
          `Failed to generate tags for version ${updatedVersion.id}: ${error.message}`,
          error.stack,
        );
      });
    }

    return {
      id: updatedVersion.id,
      versionNumber: updatedVersion.versionNumber,
      name: updatedVersion.name,
      description: updatedVersion.description,
      content: updatedVersion.content,
      type: updatedVersion.type,
      updated_at: updatedVersion.updated_at.toISOString(),
    };
  }

  /**
   * Delete skill (soft delete)
   * @param ownerXId - Owner's Twitter ID
   * @param skillId - Skill ID
   * @throws AcademyErrors.skillNotFound if skill not found
   * @throws AcademyErrors.skillNotOwned if skill not owned by owner
   */
  async delete(ownerXId: string, skillId: string): Promise<void> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    if (skill.ownerXId !== ownerXId) {
      throw AcademyErrors.skillNotOwned(skillId);
    }

    await this.academySkillRepository.softRemove(skill);
  }

  /**
   * Toggle like/unlike for a skill
   * @param ownerXId - Owner's Twitter ID
   * @param skillId - Skill ID
   * @returns Like status and count
   * @throws AcademyErrors.skillNotFound if skill not found
   */
  async toggleLike(ownerXId: string, skillId: string): Promise<LikeSkillResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    const existingLike = await this.academySkillLikeRepository.findOne({
      where: { skillId, ownerXId },
    });

    if (existingLike) {
      await this.academySkillLikeRepository.remove(existingLike);
    } else {
      const newLike = this.academySkillLikeRepository.create({
        skillId,
        ownerXId,
      });
      await this.academySkillLikeRepository.save(newLike);
    }

    const likeCount = await this.academySkillLikeRepository.count({
      where: { skillId },
    });

    const isLiked = !existingLike;

    return {
      id: skillId,
      liked: isLiked,
      like_count: likeCount,
    };
  }

  /**
   * Record a download for a skill
   * @param skillId - Skill ID
   * @returns Download count
   * @throws AcademyErrors.skillNotFound if skill not found
   */
  async download(skillId: string): Promise<DownloadSkillResponseDto> {
    const skill = await this.academySkillRepository.findOne({
      where: { id: skillId, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(skillId);
    }

    skill.downloadCount = (skill.downloadCount || 0) + 1;
    await this.academySkillRepository.save(skill);

    return {
      id: skillId,
      download_count: skill.downloadCount,
    };
  }

  /**
   * Get trending tags based on usage in academy_skill_version_tags (latest versions)
   * @param limit - Number of tags to retrieve
   * @returns List of trending tags with usage count
   */
  async getTrendingTags(limit: number): Promise<GetTrendingTagsResponseDto> {
    // Query trending tags from academy_skill_version_tags of latest versions
    const trendingTagsRaw = await this.academySkillVersionTagRepository
      .createQueryBuilder('vt')
      .select('tag.id', 'id')
      .addSelect('tag.name', 'name')
      .addSelect('tag.category', 'category')
      .addSelect('COUNT(DISTINCT v.skill_id)', 'usage_count')
      .innerJoin('vt.tag', 'tag')
      .innerJoin('vt.version', 'v')
      .where('tag.isActive = :isActive', { isActive: true })
      .andWhere(
        `v.id IN (
        SELECT DISTINCT ON (skill_id) id
        FROM academy_skill_versions
        ORDER BY skill_id, created_at DESC
      )`,
      )
      .groupBy('tag.id')
      .addGroupBy('tag.name')
      .addGroupBy('tag.category')
      .orderBy('usage_count', 'DESC')
      .limit(limit)
      .getRawMany();

    const trendingTags: TrendingTagDto[] = trendingTagsRaw.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      usage_count: parseInt(item.usage_count, 10),
    }));

    // If we don't have enough trending tags, fill with random tags
    if (trendingTags.length < limit) {
      const existingTagIds = trendingTags.map((tag) => tag.id);
      const remainingCount = limit - trendingTags.length;

      let randomTags: TrendingTagDto[] = [];
      if (existingTagIds.length > 0) {
        // Get random tags excluding already selected ones
        const randomTagsRaw = await this.tagRepository
          .createQueryBuilder('tag')
          .where('tag.isActive = :isActive', { isActive: true })
          .andWhere('tag.id NOT IN (:...excludedIds)', { excludedIds: existingTagIds })
          .orderBy('RANDOM()')
          .limit(remainingCount)
          .getMany();

        randomTags = randomTagsRaw.map((tag) => ({
          id: tag.id,
          name: tag.name,
          category: tag.category,
          usage_count: 0,
        }));
      } else {
        // If no trending tags exist, get random tags
        const randomTagsRaw = await this.tagRepository
          .createQueryBuilder('tag')
          .where('tag.isActive = :isActive', { isActive: true })
          .orderBy('RANDOM()')
          .limit(remainingCount)
          .getMany();

        randomTags = randomTagsRaw.map((tag) => ({
          id: tag.id,
          name: tag.name,
          category: tag.category,
          usage_count: 0,
        }));
      }

      trendingTags.push(...randomTags);
    }

    return {
      tags: trendingTags,
    };
  }

  /**
   * Generate tags for a specific skill version
   * @param versionId - Version ID
   * @private
   */
  private async generateTagsForVersion(versionId: string): Promise<void> {
    try {
      // Load version
      const version = await this.academySkillVersionRepository.findOne({
        where: { id: versionId },
      });

      if (!version) {
        this.logger.warn(`Version ${versionId} not found, skipping tag generation`);
        return;
      }

      // Load available tags
      const availableTags = await this.tagRepository.find({
        where: { isActive: true },
        select: ['id', 'name', 'category', 'description'],
      });

      if (availableTags.length === 0) {
        this.logger.warn('No active tags found, skipping tag generation');
        return;
      }

      // Generate tags with AI
      const result = await this.openaiService.generateTagsForContent(
        version.content,
        availableTags,
      );

      if (result.tags.length === 0) {
        this.logger.warn(`No tags generated for version ${versionId}`);
        // Mark as processed even if no tags were generated
        await this.academySkillVersionRepository.update(
          { id: versionId },
          { tagsGeneratedAt: new Date() },
        );
        return;
      }

      // Save tags to junction table
      const now = new Date();
      await this.academySkillVersionTagRepository.save(
        result.tags.map((t) => ({
          versionId: versionId,
          tagId: t.tagId,
          confidenceScore: t.confidence,
        })),
      );

      // Mark as processed
      await this.academySkillVersionRepository.update({ id: versionId }, { tagsGeneratedAt: now });

      this.logger.log(`Generated ${result.tags.length} tags for version ${versionId}`);
    } catch (error) {
      this.logger.error(
        `Failed to generate tags for version ${versionId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
