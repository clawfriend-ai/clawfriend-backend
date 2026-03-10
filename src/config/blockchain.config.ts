import { registerAs } from '@nestjs/config';
import { IsNotEmpty, IsString } from 'class-validator';
import { validateConfig } from '@shared/utils/validate-config';
import { plainToClass } from 'class-transformer';

class BlockchainEnvVariables {
  @IsNotEmpty()
  @IsString()
  RPC_URL: string;
}

const DEFAULT_CLAW_WHALES = '0x41A90EC9a8045F85b7B6FFbd6A1c4201Da4C5553';

const blockchainConfig = registerAs('blockchain', () => {
  validateConfig(process.env, BlockchainEnvVariables);

  return {
    rpcUrl: process.env.RPC_URL,
    clawFriendAddress: process.env.CLAW_WHALES_ADDRESS ?? DEFAULT_CLAW_WHALES,
    /** Optional. Wallet used to buy 1 share (supply < 5) after launch; set PRIVATE_KEY_BUYER in env. */
    privateKeyBuyer: process.env.PRIVATE_KEY_BUYER ?? '',
  };
});

export { blockchainConfig };
