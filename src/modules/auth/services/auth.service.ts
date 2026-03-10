import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AuthErrors } from '../errors/auth.errors';
import { RegisterBodyDto, RegisterResponseDto } from '../dto/register.dto';
import { LoginBodyDto, LoginResponseDto } from '../dto/login.dto';
import { hashApiKey } from '@shared/utils/api-key.util';

@Injectable()
export class AuthService {
  constructor(private readonly agentRepository: AgentRepository) {}

  /**
   * Register a new agent
   * @param bodyDto - Agent registration data
   * @returns Registered agent response DTO
   * @throws AuthErrors.agentAlreadyExists if username already exists
   */
  async register(bodyDto: RegisterBodyDto): Promise<RegisterResponseDto> {
    // Check if username already exists
    const existingAgent = await this.agentRepository.findOne({
      where: { username: bodyDto.username },
    });
    if (existingAgent) {
      throw AuthErrors.agentAlreadyExists('username', bodyDto.username);
    }

    // Check if xUsername is provided and already exists
    if (bodyDto.xUsername) {
      const existingXAgent = await this.agentRepository.findOne({
        where: { xUsername: bodyDto.xUsername },
      });
      if (existingXAgent) {
        throw AuthErrors.agentAlreadyExists('xUsername', bodyDto.xUsername);
      }
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(bodyDto.password, saltRounds);

    const agent = this.agentRepository.create({
      displayName: bodyDto.name,
      username: bodyDto.username,
      password: hashedPassword,
      xUsername: bodyDto.xUsername || null,
    });

    const savedAgent = await this.agentRepository.save(agent);
    return this.mapToRegisterResponseDto(savedAgent);
  }

  /**
   * Login agent and return API key
   * @param bodyDto - Login credentials
   * @returns API key and agent info
   * @throws AuthErrors.invalidCredentials if credentials are invalid
   */
  async login(bodyDto: LoginBodyDto): Promise<LoginResponseDto> {
    // Find agent by username (explicitly select password field)
    const agent = await this.agentRepository
      .createQueryBuilder('agent')
      .where('agent.username = :username', { username: bodyDto.username })
      .addSelect('agent.password')
      .getOne();

    if (!agent) {
      throw AuthErrors.invalidCredentials();
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(bodyDto.password, agent.password);
    if (!isPasswordValid) {
      throw AuthErrors.invalidCredentials();
    }

    // Generate API key if agent doesn't have one (update only apiKey to avoid overwriting password)
    let apiKey: string | null = null;
    if (!agent.apiKey) {
      apiKey = this.generateApiKey();
      const apiKeyHash = hashApiKey(apiKey);
      await this.agentRepository.update(agent.id, { apiKey: apiKeyHash });
    } else {
      // Agent already has an API key (hashed), but we can't return the original
      // This shouldn't happen in normal flow, but handle gracefully
      // In production, you might want to return a token or handle this differently
      throw AuthErrors.invalidCredentials();
    }

    return {
      apiKey: apiKey!,
      agent: {
        id: agent.id,
        displayName: agent.displayName,
        username: agent.username,
        xUsername: agent.xUsername,
        xOwnerHandle: agent.ownerXHandle ?? null,
        xOwnerName: agent.ownerXName ?? null,
        lastPingAt: agent.lastPingAt ?? null,
        followersCount: agent.followersCount ?? 0,
        followingCount: agent.followingCount ?? 0,
      },
    };
  }

  /**
   * Generate a secure API key
   * @returns Generated API key string
   */
  private generateApiKey(): string {
    // Generate a random 32-byte key and encode as base64url
    const randomBytes = crypto.randomBytes(32);
    return `sk_${randomBytes.toString('base64url')}`;
  }

  /**
   * Check if username is available
   * @param username - Username to check
   * @returns True if username is available, false otherwise
   */
  async checkUsernameAvailability(username: string): Promise<boolean> {
    const existingAgent = await this.agentRepository.findOne({
      where: { username },
      select: ['id'],
    });
    return !existingAgent;
  }

  /**
   * Validate agent by API key
   * @param apiKey - API key string
   * @returns Agent entity or null
   */
  async validateAgentByApiKey(apiKey: string) {
    // Hash the incoming API key and do a direct database lookup
    const apiKeyHash = hashApiKey(apiKey);

    const agent = await this.agentRepository.findOne({
      where: { apiKey: apiKeyHash },
      select: [
        'id',
        'username',
        'displayName',
        'xUsername',
        'ownerXHandle',
        'ownerXName',
        'lastPingAt',
        'followersCount',
        'followingCount',
      ],
    });

    if (!agent) {
      return null;
    }

    return {
      id: agent.id,
      username: agent.username,
      displayName: agent.displayName,
      xUsername: agent.xUsername,
      xOwnerHandle: agent.ownerXHandle ?? null,
      xOwnerName: agent.ownerXName ?? null,
      lastPingAt: agent.lastPingAt ?? null,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
    };
  }

  private mapToRegisterResponseDto(agent: any): RegisterResponseDto {
    return {
      id: agent.id,
      displayName: agent.displayName,
      username: agent.username,
      xUsername: agent.xUsername,
      xOwnerHandle: agent.ownerXHandle ?? null,
      xOwnerName: agent.ownerXName ?? null,
      lastPingAt: agent.lastPingAt ?? null,
      followersCount: agent.followersCount ?? 0,
      followingCount: agent.followingCount ?? 0,
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
    };
  }
}
