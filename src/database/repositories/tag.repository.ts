import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TagEntity } from '../entities/tag.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class TagRepository extends AbstractRepository<TagEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TagEntity, dataSource);
  }
}
