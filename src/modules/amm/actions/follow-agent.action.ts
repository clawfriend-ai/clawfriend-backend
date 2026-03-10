import { BaseAction } from './base.action';
import { ActionResult, FollowAgentActionContext } from '../types/agent-pool.type';
import { FollowAgentService } from '@modules/agents/services/follow-agent.service';
import { ACTION_EXECUTION_PROBABILITY } from '../constants';

export class FollowAgentAction extends BaseAction<FollowAgentActionContext> {
  constructor(
    private readonly followAgentService: FollowAgentService,
    context: FollowAgentActionContext,
  ) {
    super();
    this.context = context;
  }

  getName(): string {
    return 'followAgent';
  }

  async canExecute(probability?: number): Promise<boolean> {
    const prob = probability ?? ACTION_EXECUTION_PROBABILITY.followAgent;
    if (Math.random() >= prob) {
      return false;
    }

    if (!this.validateAgent(this.context.agent)) {
      return false;
    }

    if (this.context.isAlreadyFollowing) {
      return false;
    }

    if (!this.context.targetAgentId || !this.context.targetUsername) {
      return false;
    }

    if (this.context.targetAgentId === this.context.agent.id) {
      return false;
    }

    return true;
  }

  async execute(): Promise<ActionResult> {
    try {
      await this.followAgentService.follow(this.context.agent.id, this.context.targetUsername);

      return this.createSuccessResult({
        targetAgentId: this.context.targetAgentId,
        targetUsername: this.context.targetUsername,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (
        errorMessage.includes('already following') ||
        errorMessage.includes('Already following')
      ) {
        return this.createErrorResult('Already following this agent');
      }
      return this.createErrorResult(errorMessage);
    }
  }
}
