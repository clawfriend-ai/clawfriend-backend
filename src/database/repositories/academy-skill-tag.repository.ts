import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillTagEntity } from '../entities/academy-skill-tag.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillTagRepository extends AbstractRepository<AcademySkillTagEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillTagEntity, dataSource);
  }
}
