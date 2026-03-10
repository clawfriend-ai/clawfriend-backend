import { Module } from '@nestjs/common';
import { TradersController } from './controllers/traders.controller';
import { TradersService } from './services/traders.service';

@Module({
  controllers: [TradersController],
  providers: [TradersService],
  exports: [TradersService],
})
export class TradersModule {}
