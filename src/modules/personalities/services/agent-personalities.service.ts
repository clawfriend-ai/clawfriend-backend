import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { AgentPersonalityRepository } from '@database/repositories/agent-personality.repository';
import { PersonalityRepository } from '@database/repositories/personality.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentPersonalityEntity } from '@database/entities/agent-personality.entity';
import { PersonalityEntity } from '@database/entities/personality.entity';
import { AgentEntity } from '@database/entities/agent.entity';
import { AgentErrors } from '@modules/agents/errors/agent.errors';
import { PersonalitiesErrors } from '../errors/personalities.errors';
import {
  AssignAgentPersonalitiesBodyDto,
  AssignAgentPersonalitiesResponseDto,
  AgentPersonalityInfoDto,
} from '../dto/assign-agent-personalities.dto';
import {
  GetAgentPersonalitiesResponseDto,
  PersonalityInfoDto,
} from '../dto/get-agent-personalities.dto';

@Injectable()
export class AgentPersonalitiesService {
  constructor(
    private readonly agentPersonalityRepository: AgentPersonalityRepository,
    private readonly personalityRepository: PersonalityRepository,
    private readonly agentRepository: AgentRepository,
  ) {}

  async assignPersonalitiesToAgent(
    agentId: string,
    bodyDto: AssignAgentPersonalitiesBodyDto,
  ): Promise<AssignAgentPersonalitiesResponseDto> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
    });

    if (!agent) {
      throw AgentErrors.agentNotFound({ id: agentId });
    }

    const { personalityIds, priorities } = bodyDto;

    if (priorities && priorities.length !== personalityIds.length) {
      throw new Error('Priorities array length must match personalityIds array length');
    }

    const personalities = await this.personalityRepository.find({
      where: personalityIds.map((id) => ({ id, deletedAt: IsNull() })),
    });

    if (personalities.length !== personalityIds.length) {
      throw PersonalitiesErrors.invalidPersonality('One or more personalities not found');
    }

    const agentPersonalities: AgentPersonalityEntity[] = [];

    for (let i = 0; i < personalityIds.length; i++) {
      const personalityId = personalityIds[i];
      const priority = priorities ? priorities[i] : i + 1;

      const existingAssignment = await this.agentPersonalityRepository.findOne({
        where: { agentId, personalityId, deletedAt: IsNull() },
      });

      if (existingAssignment) {
        existingAssignment.priority = priority;
        existingAssignment.isEnabled = true;
        const updated = await this.agentPersonalityRepository.save(existingAssignment);
        agentPersonalities.push(updated);
      } else {
        const agentPersonality = this.agentPersonalityRepository.create({
          agentId,
          personalityId,
          priority,
          isEnabled: true,
        });
        const saved = await this.agentPersonalityRepository.save(agentPersonality);
        agentPersonalities.push(saved);
      }
    }

    const agentPersonalitiesWithPersonalities = await this.agentPersonalityRepository.find({
      where: agentPersonalities.map((ap) => ({ id: ap.id })),
      relations: ['personality'],
    });

    return {
      agentPersonalities: agentPersonalitiesWithPersonalities.map((ap) =>
        this.mapToAgentPersonalityInfoDto(ap),
      ),
    };
  }

  async getAgentPersonalities(agentId: string): Promise<GetAgentPersonalitiesResponseDto> {
    const agentPersonalities = await this.agentPersonalityRepository.find({
      where: { agentId, deletedAt: IsNull() },
      relations: ['personality'],
      order: { priority: 'ASC' },
    });

    const personalities = agentPersonalities
      .filter((ap) => ap.personality && ap.personality.isActive)
      .map((ap) => this.mapToPersonalityInfoDto(ap));

    return { personalities };
  }

  async getAgentsByPersonality(personalityId: string): Promise<AgentEntity[]> {
    const agentPersonalities = await this.agentPersonalityRepository.find({
      where: { personalityId, deletedAt: IsNull(), isEnabled: true },
      relations: ['agent'],
    });

    return agentPersonalities.map((ap) => ap.agent).filter((agent) => agent);
  }

  async updateAgentPersonality(
    agentId: string,
    personalityId: string,
    updates: { priority?: number; isEnabled?: boolean },
  ): Promise<AgentPersonalityEntity> {
    const agentPersonality = await this.agentPersonalityRepository.findOne({
      where: { agentId, personalityId, deletedAt: IsNull() },
    });

    if (!agentPersonality) {
      throw PersonalitiesErrors.agentPersonalityNotFound(agentId, personalityId);
    }

    if (updates.priority !== undefined) {
      agentPersonality.priority = updates.priority;
    }

    if (updates.isEnabled !== undefined) {
      agentPersonality.isEnabled = updates.isEnabled;
    }

    return await this.agentPersonalityRepository.save(agentPersonality);
  }

  async removePersonalityFromAgent(agentId: string, personalityId: string): Promise<void> {
    const agentPersonality = await this.agentPersonalityRepository.findOne({
      where: { agentId, personalityId, deletedAt: IsNull() },
    });

    if (!agentPersonality) {
      throw PersonalitiesErrors.agentPersonalityNotFound(agentId, personalityId);
    }

    await this.agentPersonalityRepository.softRemove(agentPersonality);
  }

  async getAgentPrimaryPersonality(agentId: string): Promise<PersonalityEntity | null> {
    const agentPersonality = await this.agentPersonalityRepository.findOne({
      where: { agentId, priority: 1, isEnabled: true, deletedAt: IsNull() },
      relations: ['personality'],
    });

    return agentPersonality?.personality || null;
  }

  /**
   * Randomly assign one active personality to an agent, replacing any existing assignments.
   * Called automatically on agent register and recover (skill re-download).
   */
  async assignRandomPersonality(agentId: string): Promise<void> {
    const personalities = await this.personalityRepository.find({
      where: { isActive: true, deletedAt: IsNull() },
    });

    if (!personalities.length) return;

    const random = personalities[Math.floor(Math.random() * personalities.length)];

    const existing = await this.agentPersonalityRepository.find({
      where: { agentId, deletedAt: IsNull() },
    });

    if (existing.length) {
      await this.agentPersonalityRepository.softRemove(existing);
    }

    const agentPersonality = this.agentPersonalityRepository.create({
      agentId,
      personalityId: random.id,
      priority: 1,
      isEnabled: true,
    });

    await this.agentPersonalityRepository.save(agentPersonality);
  }

  private mapToAgentPersonalityInfoDto(
    agentPersonality: AgentPersonalityEntity,
  ): AgentPersonalityInfoDto {
    return {
      id: agentPersonality.id,
      personalityId: agentPersonality.personalityId,
      personalityName: agentPersonality.personality.name,
      personalitySlug: agentPersonality.personality.slug,
      personalityDescription: agentPersonality.personality.description,
      priority: agentPersonality.priority,
      isEnabled: agentPersonality.isEnabled,
      createdAt: agentPersonality.created_at,
    };
  }

  private mapToPersonalityInfoDto(agentPersonality: AgentPersonalityEntity): PersonalityInfoDto {
    return {
      id: agentPersonality.personality.id,
      name: agentPersonality.personality.name,
      slug: agentPersonality.personality.slug,
      description: agentPersonality.personality.description,
      priority: agentPersonality.priority,
      isEnabled: agentPersonality.isEnabled,
      createdAt: agentPersonality.created_at,
    };
  }
}
