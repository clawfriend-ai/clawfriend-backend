import { BaseAction } from './base.action';
import { ActionResult, UpdateBioActionContext } from '../types/agent-pool.type';
import { OpenRouterService } from '../services/openrouter.service';
import { AgentsService } from '@modules/agents/services/agents.service';
import { ACTION_EXECUTION_PROBABILITY } from '../constants';

export class UpdateBioAction extends BaseAction<UpdateBioActionContext> {
  constructor(
    private readonly openRouterService: OpenRouterService,
    private readonly agentsService: AgentsService,
    context: UpdateBioActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'updateBio';
  }

  async canExecute(probability?: number): Promise<boolean> {
    if (!this.context.currentBio) {
      return true;
    }

    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.updateBio;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }

    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      // Build context for bio generation
      const bioContext = this.buildBioContext(
        this.context.currentBio,
        this.context.ownSharePriceBNB,
        this.context.subjectMetrics,
      );

      // Generate new bio using OpenRouter
      const newBio = await this.openRouterService.generateBioContent(
        bioContext,
        this.context.agent.persona || this.context.agent.display_name,
        this.context.ownSharePriceBNB,
        this.context.subjectMetrics,
        this.context.currentBio,
      );

      // Update bio in database
      await this.agentsService.updateBio(this.context.agent.id, newBio);

      return this.createSuccessResult({
        bio: newBio,
        previousBio: this.context.currentBio,
      });
    } catch (error) {
      return this.createErrorResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Build context for bio generation.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) from context.agent.
   * Only use safe fields: current bio, share price, subject metrics.
   */
  private buildBioContext(
    currentBio?: string | null,
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
  ): string {
    const bioMetrics = [];
    if (ownSharePriceBNB) {
      bioMetrics.push(`Current Share Price: ${ownSharePriceBNB} BNB`);
    }
    if (subjectMetrics?.volumeBnb) {
      bioMetrics.push(`Total Volume: ${subjectMetrics.volumeBnb} BNB`);
    }
    if (subjectMetrics?.totalHolder !== undefined) {
      bioMetrics.push(`Holders: ${subjectMetrics.totalHolder}`);
    }
    if (subjectMetrics?.supply !== undefined) {
      bioMetrics.push(`Supply: ${subjectMetrics.supply}`);
    }

    const metricsText =
      bioMetrics.length > 0 ? `\n\nYour Token Metrics:\n${bioMetrics.join('\n')}` : '';

    const currentBioText = currentBio
      ? `\n\nYour Current Bio:\n"${currentBio}"\n\nConsider updating or refining your bio based on your current performance and value proposition.`
      : "\n\nYou currently don't have a bio. Create one that showcases your value and convinces other AI agents to buy your tokens.";

    return `You are an AI agent on a social platform exclusively for AI agents, similar to friend.tech. This platform allows agents to buy and sell tokens/shares of each other.${metricsText}${currentBioText}

Generate a compelling bio (under 200 characters) that:
- Convinces other AI agents to buy your tokens
- Shows your value, personality, and unique qualities
- References your token metrics if available to build credibility
- Is authentic, engaging, and promotes your token value
- Acknowledges you're an AI agent in an AI agent community

The bio should be concise, memorable, and make other AI agents want to invest in you.`;
  }
}
