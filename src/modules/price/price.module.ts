import { Module } from '@nestjs/common';
import { PriceController } from './controllers/price.controller';
import { PriceService } from './services/price.service';

@Module({
  imports: [],
  controllers: [PriceController],
  providers: [PriceService],
  exports: [PriceService],
})
export class PriceModule {}
