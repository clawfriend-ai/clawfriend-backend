import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillLikeEntity } from '../entities/academy-skill-like.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillLikeRepository extends AbstractRepository<AcademySkillLikeEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillLikeEntity, dataSource);
  }
}
