import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { AgentPoolEntity } from '../entities/agent-pool.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class AgentPoolRepository extends AbstractRepository<AgentPoolEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentPoolEntity, dataSource);
  }
}
