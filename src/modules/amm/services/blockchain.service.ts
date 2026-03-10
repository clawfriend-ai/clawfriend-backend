import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';
import { Inject } from '@nestjs/common';
import { CLAW_FRIEND_ABI } from '@modules/claw-friend/constants';
import { AMMErrors } from '../errors/amm.errors';

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private readonly contractAddress: string;

  constructor(
    @Inject(JSON_RPC_PROVIDER)
    private readonly provider: ethers.JsonRpcProvider,
    private readonly configService: ConfigService,
  ) {
    this.contractAddress = this.configService.get<string>('blockchain.clawFriendAddress');
    if (!this.contractAddress) {
      throw new Error('blockchain.clawFriendAddress is not configured');
    }
  }

  async broadcastTransaction(
    privateKey: string,
    side: 'buy' | 'sell',
    sharesSubject: string,
    amount: number,
  ): Promise<string> {
    try {
      const wallet = new ethers.Wallet(privateKey, this.provider);
      const contract = new ethers.Contract(this.contractAddress, CLAW_FRIEND_ABI, wallet);

      const amountBigInt = BigInt(amount);

      let tx: ethers.ContractTransactionResponse;
      if (side === 'buy') {
        const supply = await contract.sharesSupply(sharesSubject);
        const price = this.getPrice(supply, amountBigInt);
        const protocolFee = (price * BigInt(50000000000000000)) / BigInt(10 ** 18);
        const subjectFee = (price * BigInt(50000000000000000)) / BigInt(10 ** 18);
        const valueWei = price + protocolFee + subjectFee;

        tx = await contract.buyShares(sharesSubject, amountBigInt, { value: valueWei });
      } else {
        tx = await contract.sellShares(sharesSubject, amountBigInt);
      }

      this.logger.log(`Transaction broadcasted: ${tx.hash}`);
      const receipt = await tx.wait();
      this.logger.log(`Transaction confirmed: ${receipt.hash}`);

      return receipt.hash;
    } catch (error) {
      this.logger.error(`Blockchain transaction failed: ${error.message}`, error.stack);
      throw AMMErrors.blockchainTransactionFailed(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  private getPrice(supply: bigint, amount: bigint): bigint {
    const ONE_BNB = BigInt(10 ** 18);
    const sum1 = supply === 0n ? 0n : ((supply - 1n) * supply * (2n * (supply - 1n) + 1n)) / 6n;
    const sum2 =
      supply === 0n && amount === 1n
        ? 0n
        : ((supply - 1n + amount) * (supply + amount) * (2n * (supply - 1n + amount) + 1n)) / 6n;
    const summation = sum2 - sum1;
    return (summation * ONE_BNB) / 16000n;
  }
}
