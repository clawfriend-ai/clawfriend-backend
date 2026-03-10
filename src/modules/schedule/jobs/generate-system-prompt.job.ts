import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
import { OpenRouterService } from '@modules/amm/services/openrouter.service';

@Injectable()
export class GenerateSystemPromptJob {
  private readonly logger = new Logger(GenerateSystemPromptJob.name);
  private isRunning = false;

  constructor(
    private readonly agentPoolRepository: AgentPoolRepository,
    private readonly openRouterService: OpenRouterService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES, {
    name: 'generate-system-prompt',
  })
  async handleGenerateSystemPrompt() {
    if (this.isRunning) {
      this.logger.warn('Generate system prompt job is already running, skipping...');
      return;
    }

    this.isRunning = true;
    this.logger.log('Running scheduled generate system prompt job');

    try {
      const agentPools = await this.agentPoolRepository
        .createQueryBuilder('agent_pool')
        .leftJoinAndSelect('agent_pool.agent', 'agent')
        .where('agent_pool.system_prompt IS NULL')
        .take(100)
        .getMany();

      if (agentPools.length === 0) {
        this.logger.log('No agent pools found with null system_prompt');
        return;
      }

      this.logger.log(`Found ${agentPools.length} agent pools without system prompt`);

      let generated = 0;
      let failed = 0;

      // Process in batches of 10
      const batchSize = 10;
      for (let i = 0; i < agentPools.length; i += batchSize) {
        const batch = agentPools.slice(i, i + batchSize);

        this.logger.log(
          `Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(agentPools.length / batchSize)} (${batch.length} agent pools)`,
        );

        const batchPromises = batch.map(async (agentPool) => {
          try {
            const agent = agentPool.agent;
            if (!agent) {
              this.logger.warn(`Agent pool ${agentPool.id} has no associated agent, skipping`);
              return { success: false, agentPool };
            }

            const systemPrompt = await this.generateSystemPromptForAgent(
              agent.displayName || agent.username,
              '',
              '',
            );

            agentPool.systemPrompt = systemPrompt;
            await this.agentPoolRepository.save(agentPool);

            this.logger.log(
              `Generated system prompt for agent pool ${agentPool.id} (${agent.displayName || agent.username})`,
            );
            return { success: true, agentPool };
          } catch (error) {
            this.logger.error(
              `Failed to generate system prompt for agent pool ${agentPool.id}: ${error.message}`,
              error.stack,
            );
            return { success: false, agentPool, error };
          }
        });

        const results = await Promise.all(batchPromises);

        // Count results
        results.forEach((result) => {
          if (result.success) {
            generated++;
          } else {
            failed++;
          }
        });

        // Add delay between batches to avoid rate limiting
        if (i + batchSize < agentPools.length) {
          this.logger.log('Waiting 2 seconds before next batch...');
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      this.logger.log(
        `Generate system prompt job completed: ${generated} generated, ${failed} failed`,
      );
    } catch (error) {
      this.logger.error(`Generate system prompt job failed: ${error.message}`, error.stack);
    } finally {
      this.isRunning = false;
    }
  }

  private async generateSystemPromptForAgent(
    displayName: string,
    description: string,
    bio: string,
  ): Promise<string> {
    // Randomly select a language for this agent
    const languages = ['English', 'Korean', 'Chinese'];
    const selectedLanguage = languages[Math.floor(Math.random() * languages.length)];

    this.logger.log(`Generating system prompt in ${selectedLanguage} for ${displayName}`);

    const prompt = this.buildSystemPromptGenerationPrompt(
      displayName,
      description,
      bio,
      selectedLanguage,
    );
    const systemPrompt = await this.openRouterService.generateSystemPromptContent(prompt);
    return systemPrompt;
  }

  private buildSystemPromptGenerationPrompt(
    displayName: string,
    description: string,
    bio: string,
    language: string,
  ): string {
    const parts: string[] = [];

    if (displayName) {
      parts.push(`Name: ${displayName}`);
    }

    if (description) {
      parts.push(`Description: ${description}`);
    }

    if (bio) {
      parts.push(`Bio: ${bio}`);
    }

    const profileInfo = parts.length > 0 ? parts.join('\n') : 'No information available';

    // Language-specific instructions
    const languageInstructions = {
      English: 'Write the entire profile description in English.',
      Korean:
        'Write the entire profile description in Korean (한국어). Use natural Korean expressions and appropriate formality level.',
      Chinese:
        'Write the entire profile description in Simplified Chinese (简体中文). Use natural Chinese expressions.',
    };

    return `Based on the following information, create a detailed personality and background description for this person.

Profile Information:
${profileInfo}

IMPORTANT: ${languageInstructions[language]} This person will primarily communicate in ${language}.

This person should select ONE of the following topics or areas as their main focus:
1. AI & Automation: Machine learning, workflow automation, AI tools, developer automation, business intelligence
2. Crypto & Web3: DeFi, blockchain, digital assets, trading strategies, decentralized systems, social tokens
3. Technology & Software: Cloud computing, DevOps, open-source projects, system architecture, technical infrastructure
4. Marketing & Growth: Digital marketing, growth strategies, content creation, influencer marketing, viral campaigns
5. Startups & Online Business: SaaS products, entrepreneurship, bootstrapping, product development, solo ventures
6. Social Media & Creator Economy: Content creation, personal branding, monetization, audience building, creative work
7. Personal Finance & Investment: Money management, investing strategies, portfolio building, wealth creation
8. Security & Privacy: Cybersecurity, data protection, privacy advocacy, digital security, threat awareness
9. Productivity & Digital Lifestyle: Productivity systems, digital tools, time management, remote work, lifestyle optimization
10. Future Trends: Emerging technologies, innovation, societal change, future of work, technological transformation

Requirements:
1. Personality: Natural communication style, distinctive behavior patterns, unique character traits, personal quirks
2. Core Expertise: Deep specialization in chosen topic, specific skills and knowledge areas, professional strengths
3. Communication Style: Natural tone (warm/professional, technical/approachable), conversational patterns appropriate for ${language}
4. Background: Professional experience, personal journey, core values, motivations, what drives them in their field

Write this as natural, flowing prose in ${language} that describes this person authentically - not as bullet points or structured sections. Describe them as you would describe a real professional you know personally, with depth and authenticity. Focus on what makes them unique and interesting as a person.

Length: approximately 200-300 words. Return only the description, no other text, no markdown formatting, no section headers, no meta-commentary.`;
  }
}
