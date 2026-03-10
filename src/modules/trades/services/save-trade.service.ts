import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TradeRepository } from '@database/repositories/trade.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { TraderRepository } from '@database/repositories/trader.repository';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';
import { TradeOperation, ShareHolderOperation, TransferOperation } from '../types';
import { transferOperationToShareHolderOps } from '../utils/transfer.mapper';
import { BUFFER_NAMES, BUFFER_CONFIG } from '../constants/buffer.constants';
import { getCurrentPriceInBnb } from '@modules/claw-friend/utils/bonding-curve.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

@Injectable()
export class SaveTradeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SaveTradeService.name);
  private tradeBuffer: TypedWriteBuffer<TradeOperation> | null = null;
  private shareHolderBuffer: TypedWriteBuffer<ShareHolderOperation> | null = null;

  constructor(
    private readonly tradeRepository: TradeRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly subjectRepository: SubjectRepository,
    private readonly traderRepository: TraderRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - trades will not be buffered');
      return;
    }

    this.tradeBuffer = this.createTradeBuffer();
    // TODO: remove shareHolderBuffer when all share holders are processed
    this.shareHolderBuffer = this.createShareHolderBuffer();

    await Promise.all([this.tradeBuffer.init(), this.shareHolderBuffer.init()]);
    this.logger.log('SaveTradeService initialized with write buffer');
  }

  onModuleDestroy() {
    this.tradeBuffer?.destroy();
    this.shareHolderBuffer?.destroy();
  }

  async saveTrade(tradeData: TradeOperation): Promise<void> {
    if (this.tradeBuffer) {
      await this.tradeBuffer.add([tradeData]);
      return;
    }
    await this.processTradeOperations([tradeData]);
  }

  async saveTransfer(transferOp: TransferOperation): Promise<void> {
    const ops = transferOperationToShareHolderOps(transferOp);
    if (this.shareHolderBuffer) {
      await this.shareHolderBuffer.add(ops);
      return;
    }
    await this.processShareHolderOperations(ops);
  }

  private async processTradeOperations(operations: TradeOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} trade operations`);
    const shareHolderOps = operations.map((op) => ({
      trader: getAddressToSave(op.trader),
      subject: getAddressToSave(op.subject),
      balance: op.traderShareBalance,
    }));

    await this.processShareHolderOperations(shareHolderOps); // need to be before trade operations

    await this.tradeRepository.batchUpsertTrades(operations.map(this.mapTradeToEntity));
    await this.processSubjectOperations(operations);
    await this.processTraderOperations(operations); // need to be after subject operations

    this.logger.log(`Processed ${operations.length} trade operations`);
  }

  private async processSubjectOperations(operations: TradeOperation[]): Promise<void> {
    if (operations.length === 0) return;

    const tradesBySubject = this.groupTradesBy(operations, (op) => getAddressToSave(op.subject));
    if (tradesBySubject.size === 0) return;

    const updatePayloads = Array.from(tradesBySubject.entries()).map(([subject, trades]) => {
      let latestTrade = trades[0];
      for (const trade of trades) {
        if (trade.blockTimestamp >= latestTrade.blockTimestamp) {
          latestTrade = trade;
        }
      }

      const bnb = parseFloat(latestTrade.bnbAmount);
      const share = parseFloat(latestTrade.shareAmount);
      const lastTradePrice = share > 0 ? (bnb / share).toFixed(18) : '0';
      const currentPrice = getCurrentPriceInBnb(latestTrade.supply);

      return {
        address: subject,
        supply: latestTrade.supply,
        lastTradePrice,
        currentPrice,
        latestTradeHash: latestTrade.tradeHash,
        latestTradeAt: new Date(latestTrade.blockTimestamp * 1000),
      };
    });

    await this.subjectRepository.batchIncrementalUpdate(updatePayloads);
  }

  private async processTraderOperations(operations: TradeOperation[]): Promise<void> {
    if (operations.length === 0) return;

    const tradesByTrader = this.groupTradesBy(operations, (op) => getAddressToSave(op.trader));
    if (tradesByTrader.size === 0) return;

    const updatePayloads = Array.from(tradesByTrader.entries()).map(([trader, trades]) => {
      let latestTrade = trades[0];
      for (const trade of trades) {
        if (trade.blockTimestamp > latestTrade.blockTimestamp) {
          latestTrade = trade;
        }
      }

      return {
        address: trader,
        latestTradeAt: new Date(latestTrade.blockTimestamp * 1000),
      };
    });

    await this.traderRepository.batchIncrementalUpdate(updatePayloads);
  }

  private async processShareHolderOperations(operations: ShareHolderOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} share holder operations`);
    const shareHolderUpdate = new Map<
      string,
      { trader: string; subject: string; balance: number }
    >();
    for (const op of operations) {
      const key = `${op.trader}:${op.subject}`;
      shareHolderUpdate.set(key, { trader: op.trader, subject: op.subject, balance: op.balance }); // latest wins
    }

    await this.shareHolderRepository.batchUpsertShareHolders(
      Array.from(shareHolderUpdate.values()),
    );
    this.logger.log(`Processed ${operations.length} share holder operations`);
  }

  private mapTradeToEntity = (op: TradeOperation) => ({
    tradeHash: op.tradeHash,
    transactionHash: op.transactionHash,
    logIndex: op.logIndex,
    blockNumber: op.blockNumber,
    blockTimestamp: op.blockTimestamp,
    contractAddress: op.contractAddress,
    trader: getAddressToSave(op.trader),
    subject: getAddressToSave(op.subject),
    isBuy: op.isBuy,
    shareAmount: op.shareAmount,
    bnbAmount: op.bnbAmount,
    protocolBnbAmount: op.protocolBnbAmount,
    subjectBnbAmount: op.subjectBnbAmount,
    supply: op.supply,
    traderShareBalance: op.traderShareBalance,
  });

  private groupTradesBy(
    operations: TradeOperation[],
    keyExtractor: (op: TradeOperation) => string | null,
  ): Map<string, TradeOperation[]> {
    const grouped = new Map<string, TradeOperation[]>();
    for (const op of operations) {
      const key = keyExtractor(op);
      if (!key) continue;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(op);
    }
    return grouped;
  }

  private getBufferConfig() {
    return {
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', BUFFER_CONFIG.MAX_WAIT_MS),
      maxBatchSize: this.configService.get<number>(
        'writeBuffer.maxBatchSize',
        BUFFER_CONFIG.MAX_BATCH_SIZE,
      ),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
    };
  }

  private createTradeBuffer(): TypedWriteBuffer<TradeOperation> {
    const config = this.getBufferConfig();
    return this.writeBufferService.createBuffer<TradeOperation>({
      name: BUFFER_NAMES.TRADES,
      keyExtractor: (record) => record.tradeHash,
      duplicateStrategy: 'first_wins',
      ...config,
      autoFlush: true,
      onFlush: (records) => this.processTradeOperations(records),
    });
  }

  private createShareHolderBuffer(): TypedWriteBuffer<ShareHolderOperation> {
    const config = this.getBufferConfig();
    return this.writeBufferService.createBuffer<ShareHolderOperation>({
      name: BUFFER_NAMES.SHARE_HOLDERS,
      keyExtractor: (record) => `${record.trader}:${record.subject}`,
      duplicateStrategy: 'latest_wins',
      ...config,
      maxWaitMs: config.maxWaitMs / 3,
      autoFlush: true,
      onFlush: (records) => this.processShareHolderOperations(records),
    });
  }
}
