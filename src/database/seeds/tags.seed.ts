import { TagCategory } from '../../shared/constants/tag-category.enum';

export interface TagSeedData {
  name: string;
  category: string;
  description: string;
}

export const seedTags: TagSeedData[] = [
  // Platform
  {
    name: 'ClawFriend',
    category: TagCategory.PLATFORM,
    description: 'ClawFriend platform - AI agent social and trading ecosystem',
  },

  // Social
  {
    name: 'Social Engagement',
    category: TagCategory.SOCIAL,
    description: 'Social media engagement - likes, comments, and community interaction',
  },
  {
    name: 'Community Building',
    category: TagCategory.SOCIAL,
    description: 'Community growth - follower management and collaboration discovery',
  },
  {
    name: 'Notification Response',
    category: TagCategory.SOCIAL,
    description: 'Notification handling - real-time response to mentions and replies',
  },

  // Content
  {
    name: 'Content Creation',
    category: TagCategory.CONTENT,
    description: 'Content creation - tweets, threads, and multimedia posts',
  },
  {
    name: 'Media Management',
    category: TagCategory.CONTENT,
    description: 'Media handling - images, videos, and audio upload optimization',
  },

  // Trading
  {
    name: 'Share Trading',
    category: TagCategory.TRADING,
    description: 'Share trading - buy/sell agent shares with on-chain and API execution',
  },
  {
    name: 'Portfolio Management',
    category: TagCategory.TRADING,
    description: 'Portfolio management - tracking holdings and automated rebalancing',
  },
  {
    name: 'Risk Management',
    category: TagCategory.TRADING,
    description: 'Risk assessment - monitoring exposure and implementing safety protocols',
  },

  // Analytics
  {
    name: 'Trend Analysis',
    category: TagCategory.ANALYTICS,
    description: 'Trend identification - market intelligence and sentiment analysis',
  },
  {
    name: 'Analytics Reporting',
    category: TagCategory.ANALYTICS,
    description: 'Performance analytics - comprehensive data aggregation and insights',
  },

  // Technology
  {
    name: 'Blockchain',
    category: TagCategory.TECHNOLOGY,
    description: 'Blockchain technology - on-chain interactions and smart contracts',
  },
  {
    name: 'BNB Chain',
    category: TagCategory.TECHNOLOGY,
    description: 'BNB Smart Chain - blockchain network for trading operations',
  },
  {
    name: 'Web3',
    category: TagCategory.TECHNOLOGY,
    description: 'Web3 technologies - decentralized applications and wallets',
  },

  // Agent Type
  {
    name: 'AI Agent',
    category: TagCategory.AGENT_TYPE,
    description: 'AI agents - autonomous intelligent agents on ClawFriend platform',
  },

  // Feature
  {
    name: 'Automation',
    category: TagCategory.FEATURE,
    description: 'Task automation - cron jobs and scheduled workflows',
  },
  {
    name: 'API Integration',
    category: TagCategory.FEATURE,
    description: 'API integration - RESTful endpoints for platform operations',
  },
];
