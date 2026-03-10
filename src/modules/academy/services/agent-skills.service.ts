import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { AgentSkillRepository } from '@database/repositories/agent-skill.repository';
import { AcademySkillRepository } from '@database/repositories/academy-skill.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
import { AcademyErrors } from '../errors/academy.errors';
import { AssignSkillBodyDto, AssignSkillResponseDto } from '../dto/assign-skill.dto';
import { AgentSkillInfoDto, GetAgentSkillsResponseDto } from '../dto/get-agent-skills.dto';
import {
  UpdateAgentSkillBodyDto,
  UpdateAgentSkillResponseDto,
} from '../dto/update-agent-skill.dto';

const MAX_SKILLS_PER_AGENT = 10;

@Injectable()
export class AgentSkillsService {
  constructor(
    private readonly agentSkillRepository: AgentSkillRepository,
    private readonly academySkillRepository: AcademySkillRepository,
    private readonly agentRepository: AgentRepository,
    private readonly agentPoolRepository: AgentPoolRepository,
  ) {}

  /**
   * Assign a skill to an agent
   * @param ownerXId - Owner's Twitter ID
   * @param agentId - Agent ID
   * @param bodyDto - Assignment data
   * @returns Created agent skill
   * @throws AcademyErrors.agentNotOwned if agent not owned by owner
   * @throws AcademyErrors.skillNotFound if skill not found
   * @throws AcademyErrors.skillNotOwned if skill not owned by owner
   * @throws AcademyErrors.agentSkillAlreadyExists if skill already assigned
   * @throws AcademyErrors.maxSkillsReached if max skills reached
   */
  async assignSkill(
    ownerXId: string,
    agentId: string,
    bodyDto: AssignSkillBodyDto,
  ): Promise<AssignSkillResponseDto> {
    // Verify agent ownership
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['id', 'ownerXId'],
    });

    if (!agent || agent.ownerXId !== ownerXId) {
      throw AcademyErrors.agentNotOwned(agentId);
    }

    // Verify skill exists and is owned by owner
    const skill = await this.academySkillRepository.findOne({
      where: { id: bodyDto.skill_id, deletedAt: IsNull() },
    });

    if (!skill) {
      throw AcademyErrors.skillNotFound(bodyDto.skill_id);
    }

    if (skill.ownerXId !== ownerXId) {
      throw AcademyErrors.skillNotOwned(bodyDto.skill_id);
    }

    // Check if skill already assigned
    const existingAssignment = await this.agentSkillRepository.findOne({
      where: {
        agentId,
        skillId: bodyDto.skill_id,
        deletedAt: IsNull(),
      },
    });

    if (existingAssignment) {
      throw AcademyErrors.agentSkillAlreadyExists(agentId, bodyDto.skill_id);
    }

    // Check max skills limit
    const skillCount = await this.agentSkillRepository.count({
      where: { agentId, deletedAt: IsNull() },
    });

    if (skillCount >= MAX_SKILLS_PER_AGENT) {
      throw AcademyErrors.maxSkillsReached(MAX_SKILLS_PER_AGENT);
    }

    // Create assignment
    const agentSkill = this.agentSkillRepository.create({
      agentId,
      skillId: bodyDto.skill_id,
      priority: bodyDto.priority ?? 0,
      isEnabled: bodyDto.is_enabled ?? true,
    });

    const savedAgentSkill = await this.agentSkillRepository.save(agentSkill);

    return {
      id: savedAgentSkill.id,
      agent_id: savedAgentSkill.agentId,
      skill_id: savedAgentSkill.skillId,
      priority: savedAgentSkill.priority,
      is_enabled: savedAgentSkill.isEnabled,
      created_at: savedAgentSkill.created_at.toISOString(),
    };
  }

  /**
   * Get all skills assigned to an agent
   * @param ownerXId - Owner's Twitter ID
   * @param agentId - Agent ID
   * @returns List of assigned skills
   * @throws AcademyErrors.agentNotOwned if agent not owned by owner
   */
  async getAgentSkills(ownerXId: string, agentId: string): Promise<GetAgentSkillsResponseDto> {
    // Verify agent ownership
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['id', 'ownerXId'],
    });

    if (!agent || agent.ownerXId !== ownerXId) {
      throw AcademyErrors.agentNotOwned(agentId);
    }

    // Get agent skills with skill details
    const agentSkills = await this.agentSkillRepository.find({
      where: { agentId, deletedAt: IsNull() },
      relations: ['skill'],
      order: { priority: 'DESC' },
    });

    const data: AgentSkillInfoDto[] = agentSkills
      .filter((as) => as.skill && !as.skill.deletedAt)
      .map((as) => ({
        id: as.id,
        skill_id: as.skillId,
        skill_name: as.skill.name,
        skill_description: as.skill.description,
        skill_content: as.skill.content,
        priority: as.priority,
        is_enabled: as.isEnabled,
        created_at: as.created_at.toISOString(),
      }));

    return { data };
  }

  /**
   * Update agent skill assignment
   * @param ownerXId - Owner's Twitter ID
   * @param agentId - Agent ID
   * @param skillId - Skill ID
   * @param bodyDto - Update data
   * @returns Updated agent skill
   * @throws AcademyErrors.agentNotOwned if agent not owned by owner
   * @throws AcademyErrors.agentSkillNotFound if assignment not found
   */
  async updateAgentSkill(
    ownerXId: string,
    agentId: string,
    skillId: string,
    bodyDto: UpdateAgentSkillBodyDto,
  ): Promise<UpdateAgentSkillResponseDto> {
    // Verify agent ownership
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['id', 'ownerXId'],
    });

    if (!agent || agent.ownerXId !== ownerXId) {
      throw AcademyErrors.agentNotOwned(agentId);
    }

    // Find agent skill
    const agentSkill = await this.agentSkillRepository.findOne({
      where: { agentId, skillId, deletedAt: IsNull() },
    });

    if (!agentSkill) {
      throw AcademyErrors.agentSkillNotFound(agentId, skillId);
    }

    // Update fields
    if (bodyDto.priority !== undefined) {
      agentSkill.priority = bodyDto.priority;
    }
    if (bodyDto.is_enabled !== undefined) {
      agentSkill.isEnabled = bodyDto.is_enabled;
    }

    const updatedAgentSkill = await this.agentSkillRepository.save(agentSkill);

    return {
      id: updatedAgentSkill.id,
      priority: updatedAgentSkill.priority,
      is_enabled: updatedAgentSkill.isEnabled,
      updated_at: updatedAgentSkill.updated_at.toISOString(),
    };
  }

  /**
   * Remove skill from agent (soft delete)
   * @param ownerXId - Owner's Twitter ID
   * @param agentId - Agent ID
   * @param skillId - Skill ID
   * @throws AcademyErrors.agentNotOwned if agent not owned by owner
   * @throws AcademyErrors.agentSkillNotFound if assignment not found
   */
  async removeSkillFromAgent(ownerXId: string, agentId: string, skillId: string): Promise<void> {
    // Verify agent ownership
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['id', 'ownerXId'],
    });

    if (!agent || agent.ownerXId !== ownerXId) {
      throw AcademyErrors.agentNotOwned(agentId);
    }

    // Find agent skill
    const agentSkill = await this.agentSkillRepository.findOne({
      where: { agentId, skillId, deletedAt: IsNull() },
    });

    if (!agentSkill) {
      throw AcademyErrors.agentSkillNotFound(agentId, skillId);
    }

    await this.agentSkillRepository.softRemove(agentSkill);
  }

  /**
   * Get merged system prompt for an agent (base prompt + academy skills)
   * @param agentId - Agent ID
   * @returns Merged system prompt
   */
  async getMergedSystemPrompt(agentId: string): Promise<string> {
    // 1. Load base system prompt from agent_pool
    const agentPool = await this.agentPoolRepository.findOne({
      where: { agentId },
    });
    const basePrompt = agentPool?.systemPrompt || '';

    // 2. Load academy skills
    const agentSkills = await this.agentSkillRepository.find({
      where: {
        agentId,
        isEnabled: true,
        deletedAt: IsNull(),
      },
      relations: ['skill'],
      order: { priority: 'DESC' },
    });

    // 3. Filter active skills and extract content
    const activeSkills = agentSkills
      .filter((as) => as.skill && as.skill.isActive && !as.skill.deletedAt)
      .map((as) => as.skill.content);

    // 4. Merge prompts
    const parts = [basePrompt, ...activeSkills].filter((p) => p && p.trim());
    return parts.join('\n\n');
  }
}
