import { TransferOperation } from '../types';
import { ShareHolderOperation } from '../types';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

export interface RawTransferEventData {
  from?: string;
  to?: string;
  sharesSubject?: string;
  amount?: unknown;
  fromBalance?: unknown;
  toBalance?: unknown;
}

export interface TransferEventMetadata {
  transactionHash: string;
  blockNumber: number;
  blockTimestamp: number;
  contractAddress: string;
  logIndex: number;
}

export function mapTransferEventToOperation(
  data: RawTransferEventData,
  metadata: TransferEventMetadata,
): TransferOperation {
  const from = getAddressToSave(data.from || '');
  const to = getAddressToSave(data.to || '');
  const subject = getAddressToSave(data.sharesSubject || '');
  const amount = data.amount?.toString() ?? '0';
  const fromBalance = parseInt(data.fromBalance?.toString() ?? '0', 10) || 0;
  const toBalance = parseInt(data.toBalance?.toString() ?? '0', 10) || 0;

  return {
    from,
    to,
    subject,
    amount,
    fromBalance,
    toBalance,
    transactionHash: metadata.transactionHash,
    blockNumber: metadata.blockNumber,
    logIndex: metadata.logIndex,
  };
}

export function transferOperationToShareHolderOps(op: TransferOperation): ShareHolderOperation[] {
  return [
    { trader: op.from, subject: op.subject, balance: op.fromBalance },
    { trader: op.to, subject: op.subject, balance: op.toBalance },
  ];
}
