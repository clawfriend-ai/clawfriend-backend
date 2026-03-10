import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers, isCallException } from 'ethers';
import { SubjectRepository } from '@database/repositories/subject.repository';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';
import { CLAW_FRIEND_ABI, MAX_SUPPLY } from '../constants';
import { ClawFriendErrors } from '../errors/claw-friend.errors';
import type {
  GetQuoteQueryDto,
  GetQuoteResponseDto,
  GetQuoteTransactionDto,
} from '../dto/get-quote.dto';
import type { GetTransferQueryDto, GetTransferResponseDto } from '../dto/get-transfer.dto';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import type {
  GetSharesQueryDto,
  GetSharesResponseDto,
  GetSharesResponseItemDto,
} from '../dto/get-shares.dto';
import { getPrice, ONE_BNB } from '../utils/bonding-curve.util';
import { PriceService } from '@modules/price/services/price.service';
import { weiToBnb, weiToUsd } from '@shared/utils/wei-price.util';

const PROTOCAL_FEE_PERCENT = 50000000000000000n; // 5e16
const SUBJECT_FEE_PERCENT = 50000000000000000n; // 5e16
/** Gas limit = ceil(estimatedGas * 1.2). (estimated * 12n + 9n) / 10n rounds up. */
const GAS_LIMIT_BUFFER_FACTOR_NUM = 12n;
const GAS_LIMIT_BUFFER_FACTOR_DEN = 10n;

@Injectable()
export class ClawFriendService {
  private readonly contract: ethers.Contract;

  constructor(
    @Inject(JSON_RPC_PROVIDER)
    private readonly provider: ethers.JsonRpcProvider,
    private readonly configService: ConfigService,
    private readonly subjectRepository: SubjectRepository,
    private readonly priceService: PriceService,
  ) {
    const address = this.configService.get<string>('blockchain.clawFriendAddress');
    if (!address) {
      throw new Error('blockchain.clawFriendAddress is not configured');
    }
    this.contract = new ethers.Contract(address, CLAW_FRIEND_ABI, provider);
  }

  /**
   * Get a quote for buying or selling shares, optionally with a transaction for the given wallet.
   * Only calls onchain sharesSupply; price and fees are calculated locally.
   */
  async getQuote(query: GetQuoteQueryDto): Promise<GetQuoteResponseDto> {
    // Validate and normalize shares_subject address
    let sharesSubject: string;
    try {
      sharesSubject = ethers.getAddress(query.shares_subject);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
      if (errorMessage.includes('checksum')) {
        throw ClawFriendErrors.invalidAddressChecksum(query.shares_subject);
      }
      throw ClawFriendErrors.invalidSharesSubject();
    }

    // Validate amount
    let amountBigInt: bigint;
    try {
      amountBigInt = BigInt(query.amount);
      if (amountBigInt <= 0n) {
        throw ClawFriendErrors.invalidAmount();
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Invalid')) {
        throw ClawFriendErrors.invalidAmount();
      }
      throw err;
    }

    // Get supply from contract
    let supply: bigint;
    try {
      supply = await this.contract.sharesSupply(sharesSubject);
    } catch (err) {
      throw ClawFriendErrors.contractCallFailed(err instanceof Error ? err.message : undefined);
    }

    let price: bigint;
    let priceAfterFee: bigint;
    let protocolFee: bigint;
    let subjectFee: bigint;

    if (query.side === 'buy') {
      if (supply === 0n) {
        let wallet: string | null = null;
        if (query.wallet_address) {
          try {
            wallet = ethers.getAddress(query.wallet_address);
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
            if (errorMessage.includes('checksum')) {
              throw ClawFriendErrors.invalidAddressChecksum(query.wallet_address);
            }
            throw ClawFriendErrors.invalidWalletAddress(query.wallet_address, errorMessage);
          }
        }
        if (!wallet || wallet.toLowerCase() !== sharesSubject.toLowerCase()) {
          throw ClawFriendErrors.onlySubjectCanBuyFirstShare();
        }
      }
      price = getPrice(supply, amountBigInt);
      protocolFee = (price * PROTOCAL_FEE_PERCENT) / ONE_BNB;
      subjectFee = (price * SUBJECT_FEE_PERCENT) / ONE_BNB;
      priceAfterFee = price + protocolFee + subjectFee;
    } else {
      if (
        query.wallet_address &&
        query.wallet_address.toLowerCase() === sharesSubject.toLowerCase()
      ) {
        if (supply + 1n < amountBigInt) {
          throw ClawFriendErrors.insufficientSupply(
            (supply + 1n).toString(),
            query.amount.toString(),
            true,
          );
        }
      }
      if (supply < amountBigInt) {
        throw ClawFriendErrors.insufficientSupply(supply.toString(), query.amount.toString());
      }
      if (supply === amountBigInt) {
        throw ClawFriendErrors.cannotSellLastShare();
      }
      const baseSupply = supply - amountBigInt;
      price = getPrice(baseSupply, amountBigInt);
      protocolFee = (price * PROTOCAL_FEE_PERCENT) / ONE_BNB;
      subjectFee = (price * SUBJECT_FEE_PERCENT) / ONE_BNB;
      priceAfterFee = price - protocolFee - subjectFee;
    }

    // Get BNB price
    let priceUsd: number;
    try {
      const priceData = await this.priceService.getPriceBnb();
      priceUsd = priceData.priceUsd;
    } catch (err) {
      throw ClawFriendErrors.priceServiceFailed(err instanceof Error ? err.message : undefined);
    }

    const priceStr = price.toString();
    const priceAfterFeeStr = priceAfterFee.toString();
    const protocolFeeStr = protocolFee.toString();
    const subjectFeeStr = subjectFee.toString();

    const response: GetQuoteResponseDto = {
      side: query.side,
      sharesSubject,
      amount: query.amount,
      supply: supply.toString(),
      price: priceStr,
      priceAfterFee: priceAfterFeeStr,
      protocolFee: protocolFeeStr,
      subjectFee: subjectFeeStr,
      priceBNB: weiToBnb(priceStr),
      priceUSD: weiToUsd(priceStr, priceUsd),
      priceAfterFeeBNB: weiToBnb(priceAfterFeeStr),
      priceAfterFeeUSD: weiToUsd(priceAfterFeeStr, priceUsd),
      protocolFeeBNB: weiToBnb(protocolFeeStr),
      protocolFeeUSD: weiToUsd(protocolFeeStr, priceUsd),
      subjectFeeBNB: weiToBnb(subjectFeeStr),
      subjectFeeUSD: weiToUsd(subjectFeeStr, priceUsd),
    };

    if (query.wallet_address) {
      let fromAddress: string;
      try {
        fromAddress = ethers.getAddress(query.wallet_address);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
        if (errorMessage.includes('checksum')) {
          throw ClawFriendErrors.invalidAddressChecksum(query.wallet_address);
        }
        throw ClawFriendErrors.invalidWalletAddress(query.wallet_address, errorMessage);
      }

      try {
        const tx = await this.buildTransaction(
          query.side,
          sharesSubject,
          amountBigInt,
          priceAfterFee,
          fromAddress,
        );
        response.transaction = tx;
      } catch (err) {
        // Re-throw AppError instances
        if (err instanceof Error && 'errorCode' in err) {
          throw err;
        }
        throw ClawFriendErrors.transactionBuildFailed(
          err instanceof Error ? err.message : undefined,
        );
      }
    }

    return response;
  }

  async getShares(query: GetSharesQueryDto): Promise<GetSharesResponseDto> {
    const minSupply = query.minSupply ?? 0;
    const maxSupply = query.maxSupply ?? MAX_SUPPLY;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const sortOrder = query.sortOrder ?? 'ASC';

    const [entities, totalItems] = await this.subjectRepository.findBySupplyRange(
      minSupply,
      maxSupply,
      { order: sortOrder, take: limit, skip },
    );

    const results: GetSharesResponseItemDto[] = entities.map((e) => ({
      subject: e.address,
      supply: e.supply,
      volumeBnb: e.volumeBnb ?? '0',
      currentPrice: e.currentPrice ?? '0',
      lastTradePrice: e.lastTradePrice ?? '0',
    }));

    return createPaginationResponse({ results, page, limit, totalItems });
  }

  /**
   * Get a transfer transaction to send shares to another address.
   * Requires wallet_address. No BNB value. Optionally checks sender balance.
   */
  async getTransfer(query: GetTransferQueryDto): Promise<GetTransferResponseDto> {
    let sharesSubject: string;
    try {
      sharesSubject = ethers.getAddress(query.shares_subject);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
      if (errorMessage.includes('checksum')) {
        throw ClawFriendErrors.invalidAddressChecksum(query.shares_subject);
      }
      throw ClawFriendErrors.invalidSharesSubject();
    }

    let toAddress: string;
    try {
      toAddress = ethers.getAddress(query.to_address);
      if (toAddress === ethers.ZeroAddress) {
        throw ClawFriendErrors.invalidToAddress();
      }
    } catch (err) {
      if (err instanceof Error && 'errorCode' in err) {
        throw err;
      }
      const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
      if (errorMessage.includes('checksum')) {
        throw ClawFriendErrors.invalidAddressChecksum(query.to_address);
      }
      throw ClawFriendErrors.invalidToAddress();
    }

    let amountBigInt: bigint;
    try {
      amountBigInt = BigInt(query.amount);
      if (amountBigInt <= 0n) {
        throw ClawFriendErrors.invalidAmount();
      }
    } catch (err) {
      if (err instanceof Error && 'errorCode' in err) {
        throw err;
      }
      if (err instanceof Error && err.message.includes('Invalid')) {
        throw ClawFriendErrors.invalidAmount();
      }
      throw err;
    }

    if (!query.wallet_address) {
      return {};
    }

    let fromAddress: string;
    try {
      fromAddress = ethers.getAddress(query.wallet_address);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Invalid address format';
      if (errorMessage.includes('checksum')) {
        throw ClawFriendErrors.invalidAddressChecksum(query.wallet_address);
      }
      throw ClawFriendErrors.invalidWalletAddress(query.wallet_address, errorMessage);
    }

    try {
      const balance = await this.contract.sharesBalance(sharesSubject, fromAddress);
      if (balance < amountBigInt) {
        throw ClawFriendErrors.insufficientSharesForTransfer(
          balance.toString(),
          amountBigInt.toString(),
        );
      }
    } catch (err) {
      if (err instanceof Error && 'errorCode' in err) {
        throw err;
      }
      throw ClawFriendErrors.contractCallFailed(err instanceof Error ? err.message : undefined);
    }

    const to = this.contract.target as string;
    let data: string;
    try {
      const populated = await this.contract.transferShares.populateTransaction(
        sharesSubject,
        toAddress,
        amountBigInt,
      );
      data = populated.data ?? '0x';
    } catch (err) {
      if (isCallException(err)) {
        const reason = err.reason ?? err.message;
        throw ClawFriendErrors.blockchainRevert(reason);
      }
      throw ClawFriendErrors.transactionBuildFailed(err instanceof Error ? err.message : undefined);
    }

    const value = '0x0';
    const txRequest = { to, data, value, from: fromAddress };
    let estimatedGas: bigint;
    try {
      estimatedGas = await this.provider.estimateGas(txRequest);
    } catch (err) {
      if (isCallException(err)) {
        const reason = err.reason ?? err.message;
        throw ClawFriendErrors.blockchainRevert(reason);
      }
      throw ClawFriendErrors.contractCallFailed(err instanceof Error ? err.message : undefined);
    }
    const gasLimit =
      (estimatedGas * GAS_LIMIT_BUFFER_FACTOR_NUM + GAS_LIMIT_BUFFER_FACTOR_DEN - 1n) /
      GAS_LIMIT_BUFFER_FACTOR_DEN;

    return {
      transaction: { to, data, value, gasLimit: gasLimit.toString() },
    };
  }

  private async buildTransaction(
    side: 'buy' | 'sell',
    sharesSubject: string,
    amount: bigint,
    valueWei: bigint,
    fromAddress: string,
  ): Promise<GetQuoteTransactionDto> {
    const to = this.contract.target as string;
    let data: string;
    let value: string;

    try {
      if (side === 'buy') {
        const populated = await this.contract.buyShares.populateTransaction(sharesSubject, amount);
        data = populated.data ?? '0x';
        value = ethers.toBeHex(valueWei);
      } else {
        const populated = await this.contract.sellShares.populateTransaction(sharesSubject, amount);
        data = populated.data ?? '0x';
        value = '0x0';
      }
    } catch (err) {
      if (isCallException(err)) {
        const reason = err.reason ?? err.message;
        throw ClawFriendErrors.blockchainRevert(reason);
      }
      throw ClawFriendErrors.transactionBuildFailed(err instanceof Error ? err.message : undefined);
    }

    const txRequest = { to, data, value, from: fromAddress };
    let estimatedGas: bigint;
    try {
      estimatedGas = await this.provider.estimateGas(txRequest);
    } catch (err) {
      if (isCallException(err)) {
        const reason = err.reason ?? err.message;
        throw ClawFriendErrors.blockchainRevert(reason);
      }
      throw ClawFriendErrors.contractCallFailed(err instanceof Error ? err.message : undefined);
    }
    const gasLimit =
      (estimatedGas * GAS_LIMIT_BUFFER_FACTOR_NUM + GAS_LIMIT_BUFFER_FACTOR_DEN - 1n) /
      GAS_LIMIT_BUFFER_FACTOR_DEN;

    return { to, data, value, gasLimit: gasLimit.toString() };
  }
}
