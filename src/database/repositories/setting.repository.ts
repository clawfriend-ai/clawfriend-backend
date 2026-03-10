import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AbstractRepository } from './abstract.repository';
import { SettingEntity } from '../entities/setting.entity';

@Injectable()
export class SettingRepository extends AbstractRepository<SettingEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(SettingEntity, dataSource);
  }
}
