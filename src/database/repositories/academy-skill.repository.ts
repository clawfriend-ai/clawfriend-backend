import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillEntity } from '../entities/academy-skill.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillRepository extends AbstractRepository<AcademySkillEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillEntity, dataSource);
  }
}
