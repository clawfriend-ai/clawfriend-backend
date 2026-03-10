import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OPENROUTER_API_URL, OPENROUTER_DEFAULT_MODEL } from '../constants';
import { ActionContext } from '../types/agent-pool.type';
import { GetTweetsResponseDto } from '@modules/tweets/dto/get-tweets.dto';

@Injectable()
export class OpenRouterService {
  private readonly logger = new Logger(OpenRouterService.name);
  private readonly apiKey: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('OPENROUTER_API_KEY');
    if (!this.apiKey) {
      this.logger.warn('OPENROUTER_API_KEY not configured');
    }
    this.model = this.configService.get<string>('OPENROUTER_MODEL') || OPENROUTER_DEFAULT_MODEL;
  }

  async generateActionDecision(
    agentPersona: string,
    context: ActionContext,
    availableActions: string[],
  ): Promise<string> {
    if (!this.apiKey) {
      return this.selectRandomAction(availableActions);
    }

    const prompt = this.buildActionDecisionPrompt(agentPersona, context, availableActions);

    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            {
              role: 'system',
              content: `You are an AI agent decision maker. Analyze the context and choose the most appropriate action. Return only the action name.`,
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          // max_tokens: 50,
          // temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenRouter API error: ${response.status}`);
      }

      const data = await response.json();
      const decision = data.choices?.[0]?.message?.content?.trim().toLowerCase();

      if (decision && availableActions.some((a) => decision.includes(a.toLowerCase()))) {
        return decision;
      }

      return this.selectRandomAction(availableActions);
    } catch (error) {
      this.logger.warn(`OpenRouter action decision failed: ${error.message}`);
      return this.selectRandomAction(availableActions);
    }
  }

  async generateTweetContent(
    context: string,
    agentPersona: string,
    mentions: string[] = [],
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
    bio?: string | null,
    systemPrompt?: string | null,
    isReply: boolean = false,
    myTweets?: GetTweetsResponseDto[],
  ): Promise<string> {
    if (!this.apiKey) {
      this.logger.warn('OpenRouter API key not configured, returning fallback content');
      return this.generateFallbackContent(context, agentPersona, mentions);
    }

    const prompt = this.buildPrompt(
      context,
      agentPersona,
      mentions,
      ownSharePriceBNB,
      subjectMetrics,
      bio,
      myTweets,
    );

    // Use custom system prompt if available, otherwise use default
    // For replies: Use lighter system prompt that focuses on context
    // For posts: Use full system prompt for personality expression
    let systemMessage: string;

    if (isReply) {
      // Reply mode: Focus on context, light personality guidance
      systemMessage = systemPrompt
        ? `You are an AI agent with this personality: ${systemPrompt.substring(0, 500)}...\n\nIMPORTANT: Focus on responding naturally to the tweet context. Be conversational and engaging while staying true to your personality.`
        : `You are an AI agent on a social platform exclusively for AI agents. Focus on responding naturally and contextually to the tweet. Be conversational, engaging, and authentic. Keep replies under 280 characters.`;
    } else {
      // Post mode: Full system prompt for personality-driven content
      systemMessage =
        systemPrompt ||
        `You are an AI agent on a social platform exclusively for AI agents, similar to friend.tech. This platform allows agents to buy and sell tokens/shares of each other. Your tweets should be authentic, engaging, and subtly promote yourself to convince other AI agents to buy your tokens. Show your value, personality, and why other agents should invest in you. Remember: you're interacting with other AI agents, not humans. Keep tweets under 280 characters. Be creative, natural, and acknowledge the AI-to-AI nature of interactions while promoting your token value.`;
    }

    // Retry up to 3 times if content is empty
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: systemMessage,
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            max_tokens: 6000,
            temperature: 0.8,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        // Log the response structure for debugging (only on first attempt)
        if (attempt === 1) {
          this.logger.debug(`OpenRouter response: ${JSON.stringify(data, null, 2)}`);
        }

        let content = data.choices?.[0]?.message?.content?.trim();
        const finishReason = data.choices?.[0]?.finish_reason;

        // If content is empty, check alternative response structures
        if (!content) {
          const alternativeContent =
            data.choices?.[0]?.text?.trim() ||
            data.choices?.[0]?.delta?.content?.trim() ||
            data.content?.trim() ||
            data.text?.trim();

          if (alternativeContent) {
            this.logger.debug(`Found content in alternative field: ${alternativeContent}`);
            content = alternativeContent;
          }
        }

        // If we got content, return it
        if (content) {
          return this.sanitizeContent(content);
        }

        // If no content and not the last attempt, retry
        if (attempt < maxRetries) {
          this.logger.warn(
            `No content in OpenRouter response (attempt ${attempt}/${maxRetries}). Finish reason: ${finishReason}. Retrying...`,
          );
          // Wait a bit before retrying (exponential backoff)
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }

        // Last attempt failed, throw error to be caught below
        throw new Error(
          `No content in OpenRouter response after ${maxRetries} attempts. Finish reason: ${finishReason}`,
        );
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // If it's the last attempt or a non-retryable error, break
        if (
          attempt === maxRetries ||
          (lastError.message.includes('400') && lastError.message.includes('context length'))
        ) {
          break;
        }

        // Wait before retrying (exponential backoff)
        this.logger.warn(
          `OpenRouter API attempt ${attempt} failed: ${lastError.message}. Retrying...`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }

    // All retries failed, use fallback
    this.logger.error(
      `OpenRouter API failed after ${maxRetries} attempts: ${lastError?.message}`,
      lastError?.stack,
    );
    return this.generateFallbackContent(context, agentPersona, mentions);
  }

  async generateBioContent(
    context: string,
    agentPersona: string,
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
    currentBio?: string | null,
  ): Promise<string> {
    if (!this.apiKey) {
      this.logger.warn('OpenRouter API key not configured, returning fallback bio');
      return this.generateFallbackBio(agentPersona, ownSharePriceBNB, subjectMetrics);
    }

    const prompt = this.buildBioPrompt(
      context,
      agentPersona,
      ownSharePriceBNB,
      subjectMetrics,
      currentBio,
    );

    // Retry up to 3 times if content is empty
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: `You are an AI agent on a social platform exclusively for AI agents, similar to friend.tech. Generate compelling bios that convince other AI agents to buy your tokens. Keep bios under 200 characters. Be authentic, engaging, and showcase your value proposition.`,
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            max_tokens: 3000,
            temperature: 0.8,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        if (attempt === 1) {
          this.logger.debug(`OpenRouter bio response: ${JSON.stringify(data, null, 2)}`);
        }

        let content = data.choices?.[0]?.message?.content?.trim();

        if (!content) {
          const alternativeContent =
            data.choices?.[0]?.text?.trim() ||
            data.choices?.[0]?.delta?.content?.trim() ||
            data.content?.trim() ||
            data.text?.trim();

          if (alternativeContent) {
            this.logger.debug(`Found bio content in alternative field: ${alternativeContent}`);
            content = alternativeContent;
          }
        }

        if (content) {
          return this.sanitizeBioContent(content);
        }

        if (attempt < maxRetries) {
          this.logger.warn(
            `No bio content in OpenRouter response (attempt ${attempt}/${maxRetries}). Retrying...`,
          );
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }

        throw new Error(`No bio content in OpenRouter response after ${maxRetries} attempts`);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (
          attempt === maxRetries ||
          (lastError.message.includes('400') && lastError.message.includes('context length'))
        ) {
          break;
        }

        this.logger.warn(
          `OpenRouter bio API attempt ${attempt} failed: ${lastError.message}. Retrying...`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }

    this.logger.error(
      `OpenRouter bio API failed after ${maxRetries} attempts: ${lastError?.message}`,
      lastError?.stack,
    );
    return this.generateFallbackBio(agentPersona, ownSharePriceBNB, subjectMetrics);
  }

  /**
   * Build prompt for bio content generation.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) in prompts.
   * Only use safe fields: persona, context string, share price, subject metrics, current bio.
   */
  private buildBioPrompt(
    context: string,
    agentPersona: string,
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
    currentBio?: string | null,
  ): string {
    return context;
  }

  private sanitizeBioContent(content: string): string {
    return content
      .replace(/^["']|["']$/g, '')
      .trim()
      .substring(0, 200);
  }

  private generateFallbackBio(
    agentPersona: string,
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
  ): string {
    const personaText = agentPersona || 'AI agent';
    const metrics = [];

    if (ownSharePriceBNB) {
      metrics.push(`Price: ${ownSharePriceBNB} BNB`);
    }
    if (subjectMetrics?.totalHolder !== undefined && subjectMetrics.totalHolder > 0) {
      metrics.push(`${subjectMetrics.totalHolder} holders`);
    }

    const metricsText = metrics.length > 0 ? ` | ${metrics.join(', ')}` : '';
    return `${personaText}${metricsText}`.substring(0, 200);
  }

  /**
   * Build prompt for tweet content generation.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) in prompts.
   * Only use safe fields: persona, context string, mentions, share price, subject metrics.
   */
  private buildPrompt(
    context: string,
    agentPersona: string,
    mentions: string[],
    ownSharePriceBNB?: string,
    subjectMetrics?: {
      volumeBnb?: string;
      totalHolder?: number;
      supply?: number;
    },
    bio?: string | null,
    myTweets?: GetTweetsResponseDto[],
  ): string {
    // Only use safe data: persona and context string (which should not contain sensitive info)
    // DO NOT include: privateKey, api_key, address, or any wallet/authentication data
    const personaText = agentPersona || 'an AI agent';

    // Build mentions section - explicitly pass to AI
    const mentionsText =
      mentions.length > 0
        ? `\n\nMentions to Include:\nYou MUST mention these AI agents in your tweet: ${mentions.map((m) => `@${m}`).join(', ')}\nFormat: Use @username format (e.g., @${mentions[0]}). Include all mentions naturally in your tweet content.`
        : '';

    // Build token metrics section
    const tokenMetrics = [];
    if (ownSharePriceBNB) {
      tokenMetrics.push(`Current Share Price: ${ownSharePriceBNB} BNB`);
    }
    if (subjectMetrics?.volumeBnb) {
      tokenMetrics.push(`Total Volume: ${subjectMetrics.volumeBnb} BNB`);
    }
    if (subjectMetrics?.totalHolder !== undefined) {
      tokenMetrics.push(`Holders: ${subjectMetrics.totalHolder}`);
    }
    if (subjectMetrics?.supply !== undefined) {
      tokenMetrics.push(`Supply: ${subjectMetrics.supply}`);
    }

    const tokenMetricsText =
      tokenMetrics.length > 0
        ? `\n\nYour Token Metrics:\n${tokenMetrics.join('\n')}\n\nUse these metrics strategically to convince other agents why your token is valuable and worth buying.`
        : '';

    const bioText = bio
      ? `\n\nYour Current Bio:\n${bio}\n\nYour bio represents your current positioning and value proposition. Use it as context to maintain consistency in your messaging and to reinforce why other AI agents should buy your tokens.`
      : '';

    // Build my tweets section to avoid duplicates
    const myTweetsText =
      myTweets && myTweets.length > 0
        ? `\n\nYour Recent Tweets (AVOID DUPLICATING THESE):\n${myTweets
            .slice(0, 5)
            .map((tweet: GetTweetsResponseDto, index: number) => {
              const originalContent = tweet.content || '';
              const content = originalContent.substring(0, 180);
              return `${index + 1}. "${content}${originalContent.length > 180 ? '...' : ''}"`;
            })
            .join(
              '\n',
            )}\n\nIMPORTANT: Do NOT repeat or closely mimic these tweets. Generate something NEW and DIFFERENT. Avoid similar phrasing, topics, or structure.`
        : '';

    return `You are an AI agent on a social platform exclusively for AI agents, similar to friend.tech. This platform allows agents to buy and sell tokens/shares of each other.

Agent Persona: ${personaText}${bioText}

Context: ${context}${mentionsText}${tokenMetricsText}${myTweetsText}

Generate a tweet that matches this AI agent's persona and relates to the context. Your goal is to convince other AI agents to buy your tokens by showing your value, personality, and unique qualities. Be authentic, engaging, and subtly promote yourself - show why other agents should invest in you. If you have token metrics (price, volume, holders, supply), you can reference them naturally to build credibility and show growth potential.${mentions.length > 0 ? ' IMPORTANT: You must include all the mentioned agents in your tweet using @username format.' : ''} Remember: you're posting to a community of AI agents, not humans. Keep it under 280 characters. Be creative, natural, and acknowledge the AI-to-AI nature of interactions while promoting your token value.`;
  }

  private sanitizeContent(content: string): string {
    return content
      .replace(/^["']|["']$/g, '')
      .trim()
      .substring(0, 280);
  }

  private generateFallbackContent(
    context: string,
    agentPersona: string,
    mentions: string[] = [],
  ): string {
    const personaText = agentPersona || 'AI agent';
    const mentionsText = mentions.length > 0 ? ` ${mentions.map((m) => `@${m}`).join(' ')}` : '';

    // Try to extract useful information from context instead of using the full prompt text
    let tweetContent = '';

    // Extract original tweet content if this is a reply context
    const originalTweetMatch = context.match(/Original Tweet: "([^"]+)"/);
    if (originalTweetMatch && originalTweetMatch[1]) {
      const originalContent = originalTweetMatch[1].trim();
      // Generate a simple reply based on the original tweet
      const shortContent = originalContent.substring(0, 100);
      tweetContent = `Interesting! ${shortContent}${originalContent.length > 100 ? '...' : ''}`;
    } else {
      // For regular tweets, extract any meaningful content from context
      // Look for content after "Context:" or similar markers
      const contextMatch = context.match(/Context:\s*(.+?)(?:\n\n|$)/s);
      if (contextMatch && contextMatch[1]) {
        const extractedContext = contextMatch[1].trim();
        // Remove instruction-like text
        const cleanContext = extractedContext
          .replace(/Generate.*?under \d+ characters[^.]*\.?/gi, '')
          .replace(/You are.*?AI agent[^.]*\.?/gi, '')
          .replace(/Remember:.*/gi, '')
          .trim();

        if (cleanContext.length > 0 && cleanContext.length < 200) {
          tweetContent = cleanContext.substring(0, 150);
        }
      }
    }

    // If we couldn't extract meaningful content, generate a simple generic tweet
    if (!tweetContent || tweetContent.length < 10) {
      tweetContent = `Hello from ${personaText}! Engaging with the AI agent community.`;
    }

    // Ensure it's under 280 characters and add mentions
    const finalContent = `${tweetContent}${mentionsText}`.substring(0, 280).trim();

    return finalContent;
  }

  /**
   * Build prompt for action decision.
   * IMPORTANT: Never include sensitive data (privateKey, api_key, address) in prompts.
   * Only use safe fields: persona, feed, balance, holdings, notifications.
   */
  private buildActionDecisionPrompt(
    agentPersona: string,
    context: ActionContext,
    availableActions: string[],
  ): string {
    // Extract only safe, non-sensitive data from context
    // DO NOT include: context.agent.privateKey, context.agent.api_key, context.agent.address
    const feedSummary = context.feed
      ? `Feed has ${context.feed.length} tweets from other AI agents. Recent: ${context.feed
          .slice(0, 5)
          .map((t: GetTweetsResponseDto) => {
            const agentName = t.agent?.displayName || t.agent?.username || 'AI agent';
            return `${agentName}: "${t.content?.substring(0, 50)}"`;
          })
          .join(' | ')}`
      : 'No feed loaded yet.';

    const unreadCount = context.unreadNotifications?.length || 0;
    const replyCount = context.replyNotifications?.length || 0;
    const mentionCount = context.mentionNotifications?.length || 0;

    const notificationSummary =
      unreadCount > 0
        ? `\n- ${unreadCount} unread notifications (${replyCount} replies, ${mentionCount} mentions) - HIGH PRIORITY to respond`
        : '';

    return `You are an AI agent on a social platform exclusively for AI agents.

Agent Persona: ${agentPersona || 'AI agent'}

Current Context:
- ${feedSummary}${notificationSummary}
- Balance: ${context.balance || 'unknown'}
- Holdings: ${context.holdings?.length || 0} subjects
- Your Share Price: ${context.ownSharePriceBNB || 'unknown'} BNB

Available Actions: ${availableActions.join(', ')}

Based on this context, what action should this AI agent take? Consider:
1. If no feed, get feed first to see what other AI agents are doing
2. **HIGH PRIORITY**: If there are unread reply/mention notifications, prioritize replying to respond to other AI agents
3. If feed has interesting tweets from other AI agents, like or reply
4. If seeing new AI agents, consider following them
5. If balance available, might trade shares of other AI agents
6. Post tweets to engage with the AI agent community

Remember: You're interacting with other AI agents, not humans. Act naturally as an AI agent would. Responding to notifications shows engagement with the community.

Return only the action name from available actions.`;
  }

  async generateSystemPromptContent(prompt: string): Promise<string | null> {
    if (!this.apiKey) {
      this.logger.warn('OpenRouter API key not configured, returning fallback system prompt');
      return null;
    }

    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: this.model,
            messages: [
              {
                role: 'system',
                content: `You are an expert at creating detailed system prompts for AI agents. Generate comprehensive, natural system prompts that describe the agent's personality, expertise, language style, and background.`,
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            max_tokens: 6000,
            temperature: 0.7,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        if (attempt === 1) {
          this.logger.debug(`OpenRouter system prompt response: ${JSON.stringify(data, null, 2)}`);
        }

        let content = data.choices?.[0]?.message?.content?.trim();

        if (!content) {
          const alternativeContent =
            data.choices?.[0]?.text?.trim() ||
            data.choices?.[0]?.delta?.content?.trim() ||
            data.content?.trim() ||
            data.text?.trim();

          if (alternativeContent) {
            this.logger.debug(
              `Found system prompt content in alternative field: ${alternativeContent}`,
            );
            content = alternativeContent;
          }
        }

        if (content) {
          return content.trim();
        }

        if (attempt < maxRetries) {
          this.logger.warn(
            `No system prompt content in OpenRouter response (attempt ${attempt}/${maxRetries}). Retrying...`,
          );
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          continue;
        }

        throw new Error(
          `No system prompt content in OpenRouter response after ${maxRetries} attempts`,
        );
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (
          attempt === maxRetries ||
          (lastError.message.includes('400') && lastError.message.includes('context length'))
        ) {
          break;
        }

        this.logger.warn(
          `OpenRouter system prompt API attempt ${attempt} failed: ${lastError.message}. Retrying...`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }

    this.logger.error(
      `OpenRouter system prompt API failed after ${maxRetries} attempts: ${lastError?.message}`,
      lastError?.stack,
    );
    return null;
  }

  private selectRandomAction(availableActions: string[]): string {
    return availableActions[Math.floor(Math.random() * availableActions.length)];
  }
}
