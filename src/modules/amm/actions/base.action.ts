import { AgentConfig, ActionResult } from '../types/agent-pool.type';

export abstract class BaseAction<TContext = any> {
  public context!: TContext;

  abstract getName(): string;
  abstract canExecute(probability?: number): Promise<boolean>;
  abstract execute(): Promise<ActionResult>;

  setContext(context: TContext): void {
    this.context = context;
  }

  protected validateAgent(agent: AgentConfig): boolean {
    return !!(agent.id && agent.username);
  }

  protected createSuccessResult(data?: any): ActionResult {
    return {
      success: true,
      action: this.getName(),
      data,
    };
  }

  protected createErrorResult(error: string): ActionResult {
    return {
      success: false,
      action: this.getName(),
      error,
    };
  }
}
