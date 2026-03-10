import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AbstractRepository } from './abstract.repository';
import { PersonalityEntity } from '../entities/personality.entity';

@Injectable()
export class PersonalityRepository extends AbstractRepository<PersonalityEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(PersonalityEntity, dataSource);
  }
}
