import { createHash } from 'crypto';
import { ethers } from 'ethers';
import { TradeOperation } from '../types';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

export interface RawTradeEventData {
  trader?: string;
  subject?: string;
  isBuy?: any;
  shareAmount?: any;
  ethAmount?: any;
  protocolEthAmount?: any;
  subjectEthAmount?: any;
  supply?: any;
  traderShareBalance?: any;
}

export interface TradeEventMetadata {
  transactionHash: string;
  blockNumber: number;
  blockTimestamp: number;
  contractAddress: string;
  logIndex: number;
}

export function mapTradeEventToOperation(
  data: RawTradeEventData,
  metadata: TradeEventMetadata,
): TradeOperation {
  const tradeHash = createHash('sha256')
    .update(`${metadata.transactionHash}-${metadata.logIndex}`)
    .digest('hex');

  // Helper to convert wei to ether (decimal format)
  // Converts wei (e.g., "15625000000000000000") to ether (e.g., "15.625")
  const convertWeiToEther = (value: any): string => {
    if (!value) return '0';
    try {
      const strValue = value.toString().trim();

      // Handle if value is already a decimal string (shouldn't happen, but safety check)
      if (strValue.includes('.') && !strValue.includes('e') && !strValue.includes('E')) {
        // Already looks like a decimal, return as-is (but this shouldn't happen for wei values)
        return strValue;
      }

      // Convert wei to ether using formatEther
      // formatEther handles BigNumber, string, or number inputs and divides by 10^18
      const etherValue = ethers.formatEther(strValue);

      // Return the formatted ether value (formatEther already handles precision)
      return etherValue;
    } catch (error) {
      console.error('Error converting wei to ether:', value, error);
      return '0';
    }
  };

  return {
    tradeHash,
    transactionHash: metadata.transactionHash,
    logIndex: metadata.logIndex,
    blockNumber: metadata.blockNumber,
    blockTimestamp: metadata.blockTimestamp,
    contractAddress: metadata.contractAddress,
    trader: getAddressToSave(data.trader || ''),
    subject: getAddressToSave(data.subject || ''),
    isBuy: data.isBuy === 'true' || data.isBuy === true,
    shareAmount: data.shareAmount?.toString() || '0',
    bnbAmount: convertWeiToEther(data.ethAmount),
    protocolBnbAmount: convertWeiToEther(data.protocolEthAmount),
    subjectBnbAmount: convertWeiToEther(data.subjectEthAmount),
    supply: parseInt(data.supply?.toString() || '0', 10) || 0,
    traderShareBalance: parseInt(data.traderShareBalance?.toString() || '0', 10) || 0,
  };
}
