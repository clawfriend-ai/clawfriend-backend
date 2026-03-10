import { BaseAction } from './base.action';
import { ActionResult, BuySellSharesActionContext } from '../types/agent-pool.type';
import { ClawFriendService } from '@modules/claw-friend/services/claw-friend.service';
import { BlockchainService } from '../services/blockchain.service';
import { GetQuoteQueryDto } from '@modules/claw-friend/dto/get-quote.dto';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { MAX_BUY_SPEND_WEI, ACTION_EXECUTION_PROBABILITY } from '../constants';

export class BuySellSharesAction extends BaseAction<BuySellSharesActionContext> {
  constructor(
    private readonly clawFriendService: ClawFriendService,
    private readonly blockchainService: BlockchainService,
    context: BuySellSharesActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'buySellShares';
  }

  async canExecute(probability?: number): Promise<boolean> {
    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.buySellShares;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }

    if (!this.context.agent.address || !this.context.agent.privateKey) {
      return false;
    }

    if (!this.context.targetAgentAddress) {
      return false;
    }

    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      const sharesSubject = getAddressToSave(this.context.targetAgentAddress);
      let side: 'buy' | 'sell';
      const amount = 1;

      if (this.context.hasHolding) {
        side = 'sell';
      } else {
        side = 'buy';
        if (this.context.buyQuote) {
          const priceAfterFee = BigInt(this.context.buyQuote.priceAfterFee);
          if (priceAfterFee > MAX_BUY_SPEND_WEI) {
            return this.createErrorResult(
              `Buy cost ${this.context.buyQuote.priceAfterFee} exceeds max spend ${MAX_BUY_SPEND_WEI}`,
            );
          }
        }
      }

      const quoteQuery: GetQuoteQueryDto = {
        side,
        shares_subject: sharesSubject,
        amount,
        wallet_address: getAddressToSave(this.context.agent.address),
      };

      const quote = await this.clawFriendService.getQuote(quoteQuery);

      const txHash = await this.blockchainService.broadcastTransaction(
        this.context.agent.privateKey,
        side,
        sharesSubject,
        amount,
      );

      return this.createSuccessResult({
        side,
        sharesSubject,
        amount,
        txHash,
        price: quote.price,
        priceAfterFee: quote.priceAfterFee,
      });
    } catch (error) {
      return this.createErrorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }
}
