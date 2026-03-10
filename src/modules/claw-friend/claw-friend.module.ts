import { Module } from '@nestjs/common';
import { JsonRpcModule } from '@shared/providers/json-rpc.module';
import { PriceModule } from '@modules/price/price.module';
import { ClawFriendController } from './controllers/claw-friend.controller';
import { ClawFriendService } from './services/claw-friend.service';

@Module({
  imports: [JsonRpcModule, PriceModule],
  controllers: [ClawFriendController],
  providers: [ClawFriendService],
  exports: [ClawFriendService],
})
export class ClawFriendModule {}
