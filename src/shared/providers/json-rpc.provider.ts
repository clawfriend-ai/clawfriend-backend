import type { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';

export const JSON_RPC_PROVIDER = 'JSON_RPC_PROVIDER';

export const JsonRpcProviderFactory: Provider = {
  provide: JSON_RPC_PROVIDER,
  inject: [ConfigService],
  useFactory: (configService: ConfigService): ethers.JsonRpcProvider => {
    const rpcUrl = configService.get<string>('blockchain.rpcUrl');
    if (!rpcUrl) {
      throw new Error('RPC_URL environment variable is required');
    }
    return new ethers.JsonRpcProvider(rpcUrl);
  },
};
