import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PersonalitiesService } from '../services/personalities.service';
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
  GetPersonalitiesListResponseDto,
} from '../dto/get-personalities.dto';
import {
  GetPersonalityByIdParamsDto,
  GetPersonalityByIdResponseDto,
} from '../dto/get-personality-by-id.dto';

@ApiTags('Admin - Personalities')
@Controller('admin/personalities')
export class PersonalitiesController {
  constructor(private readonly personalitiesService: PersonalitiesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new personality' })
  @ApiResponse({ status: 201, type: CreatePersonalityResponseDto })
  async create(@Body() bodyDto: CreatePersonalityBodyDto): Promise<CreatePersonalityResponseDto> {
    return await this.personalitiesService.create(bodyDto);
  }

  @Get()
  @ApiOperation({ summary: 'List all personalities with pagination' })
  @ApiResponse({ status: 200, type: GetPersonalitiesListResponseDto })
  async findAll(
    @Query() query: GetPersonalitiesQueryDto,
  ): Promise<GetPersonalitiesListResponseDto> {
    return await this.personalitiesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get personality by ID' })
  @ApiResponse({ status: 200, type: GetPersonalityByIdResponseDto })
  async findById(
    @Param() params: GetPersonalityByIdParamsDto,
  ): Promise<GetPersonalityByIdResponseDto> {
    const personality = await this.personalitiesService.findById(params.id);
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

  @Put(':id')
  @ApiOperation({ summary: 'Update personality' })
  @ApiResponse({ status: 200, type: UpdatePersonalityResponseDto })
  async update(
    @Param() params: GetPersonalityByIdParamsDto,
    @Body() bodyDto: UpdatePersonalityBodyDto,
  ): Promise<UpdatePersonalityResponseDto> {
    return await this.personalitiesService.update(params.id, bodyDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete personality' })
  @ApiResponse({ status: 200 })
  async delete(@Param() params: GetPersonalityByIdParamsDto): Promise<{ message: string }> {
    await this.personalitiesService.delete(params.id);
    return { message: 'Personality deleted successfully' };
  }
}
