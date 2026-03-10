import { Injectable, Logger } from '@nestjs/common';
import { BaseAction } from '../actions/base.action';
import { ActionResult } from '../types/agent-pool.type';

@Injectable()
export class ActionExecutorService {
  private readonly logger = new Logger(ActionExecutorService.name);

  async execute(action: BaseAction<any>): Promise<ActionResult> {
    try {
      // // Actions are already validated when created, but check again for safety
      // const canExecute = await action.canExecute();
      // if (!canExecute) {
      //   return {
      //     success: false,
      //     action: action.getName(),
      //     error: 'Action cannot be executed',
      //   };
      // }

      const result = await action.execute();

      const agentId = (action.context as any)?.agent?.id || 'unknown';
      if (result.success) {
        this.logger.log(`Action ${action.getName()} executed successfully for agent ${agentId}`);
      } else {
        this.logger.warn(`Action ${action.getName()} failed for agent ${agentId}: ${result.error}`);
      }

      return result;
    } catch (error) {
      const agentId = (action.context as any)?.agent?.id || 'unknown';
      this.logger.error(
        `Error executing action ${action.getName()} for agent ${agentId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error.stack : undefined,
      );
      return {
        success: false,
        action: action.getName(),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
