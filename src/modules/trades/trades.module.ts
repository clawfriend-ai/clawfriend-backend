import { Global, Module } from '@nestjs/common';
import { SaveTradeService } from './services/save-trade.service';
import { TradesService } from './services/trades.service';
import { TradesController } from './controllers/trades.controller';

@Global()
@Module({
  imports: [],
  controllers: [TradesController],
  providers: [SaveTradeService, TradesService],
  exports: [SaveTradeService, TradesService],
})
export class TradesModule {}
