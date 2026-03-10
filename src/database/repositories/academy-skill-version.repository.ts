import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillVersionEntity } from '../entities/academy-skill-version.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillVersionRepository extends AbstractRepository<AcademySkillVersionEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillVersionEntity, dataSource);
  }
}
