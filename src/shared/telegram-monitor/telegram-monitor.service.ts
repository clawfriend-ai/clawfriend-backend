import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as TelegramBot from 'node-telegram-bot-api';
import { ETelegramChannel } from '@shared/constants/telegram-channel.enum';

/**
 * Configuration for a Telegram monitor channel
 */
export interface TelegramChannelConfig {
  name: string;
  botToken: string;
  chatId: string;
  enabled: boolean;
}

/**
 * Generic Telegram Monitor Service
 * Provides infrastructure for sending notifications to Telegram channels
 */
@Injectable()
export class TelegramMonitorService implements OnModuleInit {
  private logger = new Logger(TelegramMonitorService.name);
  private channels: Map<string, { bot: TelegramBot; config: TelegramChannelConfig }> = new Map();

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    try {
      this.initializeChannels();
    } catch (error) {
      // Never crash on initialization
      this.logger.error('Failed to initialize Telegram monitor:', error);
    }
  }

  /**
   * Initialize all configured channels from ConfigService
   */
  private initializeChannels() {
    const configs = this.loadChannelConfigs();

    configs.forEach((config) => {
      if (config.enabled && config.botToken && config.chatId) {
        try {
          const bot = new TelegramBot(config.botToken, { polling: false });
          this.channels.set(config.name, { bot, config });
          this.logger.log(
            `Initialized Telegram channel: ${config.name} (Chat ID: ${config.chatId})`,
          );
        } catch (error) {
          this.logger.error(`Failed to initialize channel ${config.name}:`, error);
        }
      }
    });

    if (this.channels.size === 0) {
      this.logger.warn('No Telegram monitor channels configured');
    }
  }

  /**
   * Load channel configurations from ConfigService
   */
  private loadChannelConfigs(): TelegramChannelConfig[] {
    const configs: TelegramChannelConfig[] = [];

    // Monitor Channel - Default channel for all notifications
    const monitorConfig = this.configService.get<{
      botToken?: string;
      channelId?: string;
      enabled: boolean;
    }>('telegram.monitor');

    if (monitorConfig?.enabled && monitorConfig.botToken && monitorConfig.channelId) {
      configs.push({
        name: ETelegramChannel.MONITOR,
        botToken: monitorConfig.botToken,
        chatId: monitorConfig.channelId,
        enabled: true,
      });
    }

    return configs;
  }

  /**
   * Send a formatted message to a specific channel
   * Supports topic ID in channelName format: <channelId>:<topicId>
   */
  private async sendToChannel(
    channelName: string,
    message: string,
    options?: TelegramBot.SendMessageOptions,
  ): Promise<void> {
    // Parse channelName to extract channel and topic ID
    const channel = this.channels.get(channelName);

    if (!channel) {
      this.logger.warn(`Channel ${channelName} not found or not configured`);
      return;
    }
    const chatId = channel.config.chatId;
    const [baseChannelName, topicId] = chatId.split(':');

    try {
      const sendOptions: TelegramBot.SendMessageOptions = {
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...options,
      };

      // Add message_thread_id if topic ID is provided
      if (topicId) {
        sendOptions.message_thread_id = parseInt(topicId, 10);
        this.logger.debug(`Sending to channel: ${baseChannelName}, topic: ${topicId}`);
      }

      await channel.bot.sendMessage(channel.config.chatId, message, sendOptions);

      this.logger.debug(`Message sent to channel: ${channelName}`);
    } catch (error) {
      this.logger.error(`Failed to send message to channel ${channelName}:`, error);
      // DO NOT throw - monitoring should never crash the app
    }
  }

  /**
   * Generic notify method - accepts any data structure
   * Automatically splits into multiple messages if too long
   * SAFE: Never throws errors - monitoring should not crash the app
   * @param config - Notification configuration
   * @param channelName - Optional channel name, defaults to ETelegramChannel.MONITOR
   */
  async notify(
    config: {
      title: string;
      request?: any;
      response?: any;
      success: boolean;
      error?: string | any; // Can be string or error object with details
      metadata?: Record<string, any>;
    },
    channelName?: string,
  ): Promise<void> {
    try {
      // Use provided channel or default to MONITOR
      const targetChannel = channelName || ETelegramChannel.MONITOR;

      // Early return if channel not configured
      if (!this.isChannelEnabled(targetChannel)) {
        this.logger.debug(`Channel ${targetChannel} not configured - skipping notification`);
        return;
      }

      const timestamp = new Date();
      const messages = this.buildNotificationMessages(config, timestamp);

      // Send all messages sequentially
      for (const message of messages) {
        await this.sendToChannel(targetChannel, message);
        // Small delay between messages to avoid rate limits
        if (messages.length > 1) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }
    } catch (error) {
      // Catch any unexpected errors to prevent app crash
      this.logger.error('Unexpected error in notify():', error);
    }
  }

  /**
   * Build notification messages - splits into multiple if needed
   */
  private buildNotificationMessages(
    config: {
      title: string;
      request?: any;
      response?: any;
      success: boolean;
      error?: string | any;
      metadata?: Record<string, any>;
    },
    timestamp: Date,
  ): string[] {
    const messages: string[] = [];
    const TELEGRAM_LIMIT = 4000; // Safe limit

    // Build header
    let currentMessage = this.buildNotificationHeader(config.title, config.success, timestamp);

    // Add request
    if (config.request) {
      const requestData = '📥 <b>REQUEST:</b>\n' + this.formatData(config.request);

      if (currentMessage.length + requestData.length < TELEGRAM_LIMIT) {
        currentMessage += requestData + '\n';
      } else {
        // Start new message for request
        messages.push(currentMessage + this.buildNotificationFooter());
        currentMessage =
          this.buildNotificationHeader(config.title + ' (cont.)', config.success, timestamp) +
          requestData;
      }
    }

    // Add response or error
    if (config.success && config.response) {
      const responseData = '📤 <b>RESPONSE:</b>\n' + this.formatData(config.response);
      if (currentMessage.length + responseData.length < TELEGRAM_LIMIT) {
        currentMessage += responseData + '\n';
      } else {
        // Start new message for response
        messages.push(currentMessage + this.buildNotificationFooter());
        currentMessage =
          this.buildNotificationHeader(config.title + ' (cont.)', config.success, timestamp) +
          responseData;
      }
    } else if (!config.success && config.error) {
      const errorData = '❌ <b>ERROR:</b>\n' + this.formatError(config.error);
      currentMessage += errorData;
    }

    // Add metadata
    if (config.metadata && Object.keys(config.metadata).length > 0) {
      let metadataStr = '📊 <b>METADATA:</b>\n';
      Object.entries(config.metadata).forEach(([key, value]) => {
        metadataStr += `• ${key}: <code>${value}</code>\n`;
      });
      currentMessage += metadataStr + '\n';
    }

    // Add footer and finalize
    currentMessage += this.buildNotificationFooter();
    messages.push(currentMessage);

    return messages;
  }

  /**
   * Format error with detailed information
   */
  private formatError(error: string | any): string {
    // Simple string error
    if (typeof error === 'string') {
      return `<code>${error}</code>\n\n`;
    }

    // Error object with details
    let errorText = '';

    // Error message
    if (error.message) {
      errorText += `<b>Message:</b> <code>${this.escapeHtml(error.message)}</code>\n`;
    }

    // Error type/name
    if (error.name || error.type) {
      errorText += `<b>Type:</b> <code>${this.escapeHtml(error.name || error.type)}</code>\n`;
    }

    // Status code
    if (error.statusCode) {
      errorText += `<b>Status Code:</b> <code>${error.statusCode}</code>\n`;
    }

    // Database query (if exists)
    if (error.query) {
      const queryPreview = this.escapeHtml(error.query.slice(0, 500));
      errorText += `\n<b>Query:</b>\n<pre>${queryPreview}${error.query.length > 500 ? '...' : ''}</pre>\n`;
    }

    // Parameters (if exists)
    if (error.parameters && Array.isArray(error.parameters)) {
      errorText += `<b>Parameters:</b> <code>${JSON.stringify(error.parameters)}</code>\n`;
    }

    // Stack trace (truncated)
    if (error.stack) {
      const stackLines = error.stack.split('\n').slice(0, 15);
      errorText += `\n<b>Stack Trace:</b>\n<pre>${this.escapeHtml(stackLines.join('\n'))}</pre>\n`;
    }

    return errorText + '\n';
  }

  /**
   * Format any data type for display
   */
  private formatData(data: any): string {
    if (typeof data === 'string') {
      return `<code>${this.escapeHtml(data)}</code>\n`;
    }

    if (typeof data === 'number' || typeof data === 'boolean') {
      return `<code>${data}</code>\n`;
    }

    // Object or array - convert to JSON (compact format saves ~60% characters)
    try {
      const json = JSON.stringify(data); // No pretty print - compact!
      // Telegram message limit: 4096 chars
      // Reserve ~500 chars for headers/footers
      const maxLength = 3500;

      if (json.length <= maxLength) {
        return `<pre>${this.escapeHtml(json)}</pre>\n`;
      }

      // If still too long, truncate
      const truncated = this.escapeHtml(json.slice(0, maxLength) + '...');
      return `<pre>${truncated}</pre>\n`;
    } catch {
      return `<code>${this.escapeHtml(String(data))}</code>\n`;
    }
  }

  /**
   * Check if a channel is enabled and configured
   */
  isChannelEnabled(channelName: string): boolean {
    return this.channels.has(channelName);
  }

  /**
   * Get all configured channel names
   */
  getConfiguredChannels(): string[] {
    return Array.from(this.channels.keys());
  }

  /**
   * Format a timestamp for display
   */
  protected formatTimestamp(date: Date): string {
    return date.toLocaleString('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  /**
   * Build a standard header for notifications
   */
  protected buildNotificationHeader(title: string, success: boolean, timestamp: Date): string {
    const status = success ? '✅ SUCCESS' : '❌ FAILED';
    const timeStr = this.formatTimestamp(timestamp);

    const headerLines = [
      `🔔 <b>${this.escapeHtml(title)}</b>`,
      '━━━━━━━━━━━━━━━━',
      `Status: ${status}`,
      `Time: <code>${timeStr}</code>`,
      '',
    ];

    return headerLines.join('\n');
  }

  /**
   * Build footer for notifications
   */
  protected buildNotificationFooter(): string {
    return '━━━━━━━━━━━━━━━━';
  }

  /**
   * Escape HTML entities to prevent Telegram parsing errors
   */
  private escapeHtml(text: string): string {
    if (!text) return '';

    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
