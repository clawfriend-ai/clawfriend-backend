import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { blockchainConfig } from '@config/blockchain.config';
import { JsonRpcProviderFactory, JSON_RPC_PROVIDER } from './json-rpc.provider';

/**
 * Global JSON RPC Provider Module
 * Provides ethers.JsonRpcProvider instance for blockchain interactions
 */
@Global()
@Module({
  imports: [ConfigModule.forFeature(blockchainConfig)],
  providers: [JsonRpcProviderFactory],
  exports: [JSON_RPC_PROVIDER],
})
export class JsonRpcModule {}
