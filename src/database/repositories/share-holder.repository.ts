import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ShareHolderEntity } from '../entities/share-holder.entity';
import { AbstractRepository } from './abstract.repository';

@Injectable()
export class ShareHolderRepository extends AbstractRepository<ShareHolderEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(ShareHolderEntity, dataSource);
  }

  async batchUpsertShareHolders(shareHolders: Partial<ShareHolderEntity>[]): Promise<void> {
    if (shareHolders.length === 0) return;

    await this.createQueryBuilder()
      .insert()
      .into(ShareHolderEntity)
      .values(shareHolders)
      .orUpdate(['balance', 'updated_at'], ['trader', 'subject'])
      .execute();
  }
}
