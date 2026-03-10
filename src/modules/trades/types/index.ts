export interface TradeOperation {
  tradeHash: string;
  transactionHash: string;
  logIndex: number;
  blockNumber: number;
  blockTimestamp: number;
  contractAddress: string;
  trader: string;
  subject: string;
  isBuy: boolean;
  shareAmount: string;
  bnbAmount: string;
  protocolBnbAmount: string;
  subjectBnbAmount: string;
  supply: number;
  traderShareBalance: number;
}

export interface ShareHolderOperation {
  trader: string;
  subject: string;
  balance: number;
}

export interface TransferOperation {
  from: string;
  to: string;
  subject: string;
  amount: string;
  fromBalance: number;
  toBalance: number;
  transactionHash?: string;
  blockNumber?: number;
  logIndex?: number;
}
