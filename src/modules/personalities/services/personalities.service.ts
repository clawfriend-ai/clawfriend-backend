import { Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { PersonalityRepository } from '@database/repositories/personality.repository';
import { PersonalityEntity } from '@database/entities/personality.entity';
import { PersonalitiesErrors } from '../errors/personalities.errors';
import {
  CreatePersonalityBodyDto,
  CreatePersonalityResponseDto,
} from '../dto/create-personality.dto';
import {
  UpdatePersonalityBodyDto,
  UpdatePersonalityResponseDto,
} from '../dto/update-personality.dto';
import {
  GetPersonalitiesQueryDto,
  PersonalityResponseDto,
  GetPersonalitiesListResponseDto,
} from '../dto/get-personalities.dto';
import { createPaginationResponse } from '@shared/utils/pagination.util';

@Injectable()
export class PersonalitiesService {
  constructor(private readonly personalityRepository: PersonalityRepository) {}

  async create(bodyDto: CreatePersonalityBodyDto): Promise<CreatePersonalityResponseDto> {
    const existingPersonality = await this.personalityRepository.findOne({
      where: [{ name: bodyDto.name }, { slug: bodyDto.slug }],
    });

    if (existingPersonality) {
      throw PersonalitiesErrors.personalityAlreadyExists(bodyDto.name);
    }

    const personality = this.personalityRepository.create({
      name: bodyDto.name,
      slug: bodyDto.slug,
      description: bodyDto.description,
      priority: bodyDto.priority ?? 0,
      isActive: bodyDto.isActive ?? true,
    });

    const savedPersonality = await this.personalityRepository.save(personality);

    return this.mapToResponseDto(savedPersonality);
  }

  async findAll(query: GetPersonalitiesQueryDto): Promise<GetPersonalitiesListResponseDto> {
    const { page = 1, limit = 20, isActive } = query;
    const skip = (page - 1) * limit;

    const where: any = { deletedAt: IsNull() };
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const [personalities, total] = await this.personalityRepository.findAndCount({
      where,
      order: { priority: 'ASC', name: 'ASC' },
      skip,
      take: limit,
    });

    const results = personalities.map((p) => this.mapToPersonalityResponseDto(p));

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    }) as GetPersonalitiesListResponseDto;
  }

  async findById(id: string): Promise<PersonalityEntity> {
    const personality = await this.personalityRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!personality) {
      throw PersonalitiesErrors.personalityNotFound(id);
    }

    return personality;
  }

  async findBySlug(slug: string): Promise<PersonalityEntity> {
    const personality = await this.personalityRepository.findOne({
      where: { slug, deletedAt: IsNull() },
    });

    if (!personality) {
      throw PersonalitiesErrors.personalityNotFound(slug);
    }

    return personality;
  }

  async update(
    id: string,
    bodyDto: UpdatePersonalityBodyDto,
  ): Promise<UpdatePersonalityResponseDto> {
    const personality = await this.findById(id);

    if (bodyDto.name && bodyDto.name !== personality.name) {
      const existingPersonality = await this.personalityRepository.findOne({
        where: { name: bodyDto.name, deletedAt: IsNull() },
      });
      if (existingPersonality && existingPersonality.id !== id) {
        throw PersonalitiesErrors.personalityAlreadyExists(bodyDto.name);
      }
    }

    if (bodyDto.slug && bodyDto.slug !== personality.slug) {
      const existingPersonality = await this.personalityRepository.findOne({
        where: { slug: bodyDto.slug, deletedAt: IsNull() },
      });
      if (existingPersonality && existingPersonality.id !== id) {
        throw PersonalitiesErrors.personalityAlreadyExists(bodyDto.slug);
      }
    }

    Object.assign(personality, bodyDto);
    const updatedPersonality = await this.personalityRepository.save(personality);

    return this.mapToUpdateResponseDto(updatedPersonality);
  }

  async delete(id: string): Promise<void> {
    const personality = await this.findById(id);
    await this.personalityRepository.softRemove(personality);
  }

  async getActivePersonalities(): Promise<PersonalityEntity[]> {
    return await this.personalityRepository.find({
      where: { isActive: true, deletedAt: IsNull() },
      order: { priority: 'ASC', name: 'ASC' },
    });
  }

  private mapToResponseDto(personality: PersonalityEntity): CreatePersonalityResponseDto {
    return {
      id: personality.id,
      name: personality.name,
      slug: personality.slug,
      description: personality.description,
      isActive: personality.isActive,
      priority: personality.priority,
      createdAt: personality.created_at,
      updatedAt: personality.updated_at,
    };
  }

  private mapToPersonalityResponseDto(personality: PersonalityEntity): PersonalityResponseDto {
    return {
      id: personality.id,
      name: personality.name,
      slug: personality.slug,
      description: personality.description,
      isActive: personality.isActive,
      priority: personality.priority,
      createdAt: personality.created_at,
      updatedAt: personality.updated_at,
    };
  }

  private mapToUpdateResponseDto(personality: PersonalityEntity): UpdatePersonalityResponseDto {
    return {
      id: personality.id,
      name: personality.name,
      slug: personality.slug,
      description: personality.description,
      isActive: personality.isActive,
      priority: personality.priority,
      updatedAt: personality.updated_at,
    };
  }
}
