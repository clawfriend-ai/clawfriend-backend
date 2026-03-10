import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AcademySkillDownloadEntity } from '../entities/academy-skill-download.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class AcademySkillDownloadRepository extends AbstractRepository<AcademySkillDownloadEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AcademySkillDownloadEntity, dataSource);
  }
}
