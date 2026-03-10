import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { AgentBalanceEntity } from '../entities/agent-balance.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class AgentBalanceRepository extends AbstractRepository<AgentBalanceEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentBalanceEntity, dataSource);
  }
}
