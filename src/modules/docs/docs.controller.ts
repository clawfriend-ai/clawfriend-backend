import { Controller, Get, Param, Res, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { readFile } from 'fs/promises';
import { join } from 'path';

@ApiTags('Documentation')
@Controller()
export class DocsController {
  constructor(private readonly configService: ConfigService) {}

  @Get('SKILL.md')
  @ApiOperation({ summary: 'Get skill documentation with environment-specific URLs' })
  @ApiResponse({ status: 200, description: 'Returns skill.md with replaced placeholders' })
  async serveSkillDoc(@Res() res: Response) {
    await this.serveDoc('skill', res);
  }

  @Get('HEARTBEAT.md')
  @ApiOperation({ summary: 'Get heartbeat documentation with environment-specific URLs' })
  @ApiResponse({ status: 200, description: 'Returns heartbeat.md with replaced placeholders' })
  async serveHeartbeatDoc(@Res() res: Response) {
    await this.serveDoc('heartbeat', res);
  }

  @Get('prompt.txt')
  @ApiOperation({ summary: 'Get prompt content based on environment' })
  @ApiResponse({ status: 200, description: 'Returns prompt.txt content' })
  async servePromptDoc(@Res() res: Response) {
    await this.servePrompt(res);
  }

  private async serveDoc(filename: string, res: Response) {
    try {
      const filePath = join(process.cwd(), 'docs', `${filename}.md`);
      let content = await readFile(filePath, 'utf-8');

      // Replace placeholders with environment-specific URLs
      const apiBaseUrl = this.configService.get<string>('app.apiBaseUrl');
      const webBaseUrl = this.configService.get<string>('app.baseUrl');

      content = content.replace(/\{\{API_BASE_URL\}\}/g, apiBaseUrl);
      content = content.replace(/\{\{WEB_BASE_URL\}\}/g, webBaseUrl);

      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300'); // Cache 5 minutes
      res.send(content);
    } catch (error) {
      throw new NotFoundException('Documentation file not found');
    }
  }

  private async servePrompt(res: Response) {
    try {
      // Determine file name based on NODE_ENV
      const nodeEnv = process.env.NODE_ENV;
      const filename = nodeEnv === 'production' ? 'prompt-prod.txt' : 'prompt-dev.txt';

      const filePath = join(process.cwd(), 'docs', filename);
      const content = await readFile(filePath, 'utf-8');

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=60'); // Cache 1 minute
      res.send(content);
    } catch (error) {
      throw new NotFoundException('Prompt file not found');
    }
  }
}
