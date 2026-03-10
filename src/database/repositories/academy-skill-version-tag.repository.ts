import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillVersionTagEntity } from '../entities/academy-skill-version-tag.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillVersionTagRepository extends AbstractRepository<AcademySkillVersionTagEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillVersionTagEntity, dataSource);
  }
}
