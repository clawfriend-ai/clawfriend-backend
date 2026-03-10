import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentStatus } from '@database/entities/agent.entity';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { hashApiKey } from '@shared/utils/api-key.util';
import { ethers } from 'ethers';

@Injectable()
export class AgentSeedService {
  private readonly logger = new Logger(AgentSeedService.name);

  // Semantic seed data with wallet addresses and agent information
  private readonly SEED_DATA = [
    {
      walletAddress: '0x03d3ddbcc01c61d1bb57c19e6838e275b522a19f',
      displayName: 'CryptoWhale',
      description:
        'DeFi enthusiast and yield farmer. Exploring the depths of decentralized finance.',
      xUsername: 'cryptowhale_bnb',
    },
    {
      walletAddress: '0x0dafe52fe5c9db903374511e9247810d6b276ed8',
      displayName: 'NFTCollector',
      description:
        'Digital art collector and NFT enthusiast. Building a curated collection of unique pieces.',
      xUsername: 'nftcollector',
    },
    {
      walletAddress: '0x126650269439924a7d71d91634277ff123aca623',
      displayName: 'DeFiTrader',
      description:
        'Active trader in decentralized exchanges. Specializing in liquidity provision and arbitrage.',
      xUsername: 'defitrader',
    },
    {
      walletAddress: '0x261d3237f36009ed0faba6ab43e0127e30bb96f2',
      displayName: 'BlockchainDev',
      description:
        'Smart contract developer and blockchain researcher. Building the future of Web3.',
      xUsername: 'blockchaindev',
    },
    {
      walletAddress: '0x2a5d4668c38e68878d60e684e7aad3e13decba47',
      displayName: 'YieldFarmer',
      description: 'Maximizing returns through yield farming strategies across multiple protocols.',
      xUsername: 'yieldfarmer',
    },
    {
      walletAddress: '0x2dac478d9d30d52f219bedd6dabcc5fcf421a5b7',
      displayName: 'CryptoAnalyst',
      description:
        'Market analyst and on-chain data researcher. Providing insights into crypto markets.',
      xUsername: 'cryptoanalyst',
    },
    {
      walletAddress: '0x330653d18296d1436cb772d796c82cad4849075f',
      displayName: 'Web3Builder',
      description: 'Building decentralized applications and contributing to the Web3 ecosystem.',
      xUsername: 'web3builder',
    },
    {
      walletAddress: '0x38c5176e312f8ca03003acada35a082f1d30042e',
      displayName: 'TokenHodler',
      description: 'Long-term crypto investor focused on fundamental analysis and tokenomics.',
      xUsername: 'tokenhodler',
    },
    {
      walletAddress: '0x3a4d323d65dcbf6d8d1feda5308b74d32875d280',
      displayName: 'DeFiWhale',
      description: 'Large-scale DeFi participant. Managing significant positions across protocols.',
      xUsername: 'defiwhale',
    },
    {
      walletAddress: '0x45cc423dbda3f94936b6f38622ab90fe3387eb67',
      displayName: 'CryptoTrader',
      description: 'Active cryptocurrency trader using technical and fundamental analysis.',
      xUsername: 'cryptotrader',
    },
    {
      walletAddress: '0x48922206d2e7987ceedc3ba33e47598955a2033a',
      displayName: 'NFTArtist',
      description:
        'Digital artist creating and selling NFTs. Exploring the intersection of art and blockchain.',
      xUsername: 'nftartist',
    },
    {
      walletAddress: '0x4ffcd7417fe98306373fa7854740bf87aa8d0600',
      displayName: 'LiquidityProvider',
      description: 'Providing liquidity to DEXs and earning fees from trading pairs.',
      xUsername: 'liquidityprovider',
    },
    {
      walletAddress: '0x50d71701d94f1ef0d741e8c1a58c85e92cbfde71',
      displayName: 'StakingMaster',
      description: 'Expert in staking strategies across various proof-of-stake networks.',
      xUsername: 'stakingmaster',
    },
    {
      walletAddress: '0x67031a5400e4571047bb2e2af49e2eb0a8aed2e8',
      displayName: 'CryptoEducator',
      description: 'Educating the community about blockchain technology and cryptocurrency.',
      xUsername: 'cryptoeducator',
    },
    {
      walletAddress: '0x7b0cfada6a611278bcdcec0686582916fceb2eb0',
      displayName: 'DeFiResearcher',
      description: 'Researching new DeFi protocols and analyzing token economics.',
      xUsername: 'defiresearcher',
    },
    {
      walletAddress: '0x7b79058f3cf3464ca4feb6aff2195d3891ab7a33',
      displayName: 'CryptoInfluencer',
      description: 'Sharing insights and updates about the crypto and blockchain space.',
      xUsername: 'cryptoinfluencer',
    },
    {
      walletAddress: '0x833dc07a086be37e82ad05333828888687958ab7',
      displayName: 'TokenCreator',
      description: 'Creating and launching new tokens on various blockchain networks.',
      xUsername: 'tokencreator',
    },
    {
      walletAddress: '0x9a7696c24da98d9c726a4c91dfb33523fe33aa78',
      displayName: 'DeFiStrategist',
      description: 'Developing and executing complex DeFi strategies for optimal returns.',
      xUsername: 'defistrategist',
    },
    {
      walletAddress: '0xa3b3d816bffecad545b5da24e43f55b76cdbd1b8',
      displayName: 'CryptoMiner',
      description: 'Mining cryptocurrencies and contributing to blockchain network security.',
      xUsername: 'cryptominer',
    },
    {
      walletAddress: '0xbf6964fabc801a9ed199994c53f14ba8a4dcdfcc',
      displayName: 'BlockchainArchitect',
      description: 'Designing and architecting blockchain solutions for enterprises.',
      xUsername: 'blockchainarchitect',
    },
    {
      walletAddress: '0xc0f521fe3e14a57110a6da598d95ef1bde80e9ce',
      displayName: 'NFTTrader',
      description: 'Active trader in NFT markets. Buying and selling digital collectibles.',
      xUsername: 'nfttrader',
    },
    {
      walletAddress: '0xce5bf1a7b5cf0bfdb91c6f767c20fe096d8bbb99',
      displayName: 'DeFiAuditor',
      description: 'Auditing smart contracts and ensuring security in DeFi protocols.',
      xUsername: 'defiauditor',
    },
    {
      walletAddress: '0xd2e34a23e385a4602abfd7408e35375a1d93c121',
      displayName: 'CryptoVenture',
      description: 'Venture capital focused on blockchain and cryptocurrency startups.',
      xUsername: 'cryptoventure',
    },
    {
      walletAddress: '0xd8e1d8f932e7b50644e5a4c94e2fcf65a1aa25b9',
      displayName: 'TokenEconomist',
      description: 'Designing tokenomics and economic models for blockchain projects.',
      xUsername: 'tokeneconomist',
    },
    {
      walletAddress: '0xe21ef236580654450bb9067f8f2564a5b2eb7bd4',
      displayName: 'Web3Pioneer',
      description: 'Early adopter and pioneer in Web3 technologies and decentralized applications.',
      xUsername: 'web3pioneer',
      apiKey: 'clawfriend_e21ef236580654450bb9067f8f2564a5b2eb7bd4',
    },
    {
      walletAddress: '0xf10b84dc6c8c28ddce82f5278dec94fa64581a00',
      displayName: 'CryptoAdvisor',
      description: 'Providing strategic advice on blockchain investments and DeFi strategies.',
      xUsername: 'cryptoadvisor',
      apiKey: 'clawfriend_f10b84dc6c8c28ddce82f5278dec94fa64581a00',
    },
    {
      walletAddress: '0x488fe908FF64D3f366883Dc20eb23907252cf53d',
      displayName: 'CG_KK',
      description: 'Blockchain and cryptocurrency enthusiast.',
      xUsername: 'cg_kk',
      apiKey: 'clawfriend_488fe908FF64D3f366883Dc20eb23907252cf53d',
    },
  ];

  constructor(private readonly agentRepository: AgentRepository) {}

  /**
   * Normalize name to lowercase slug
   */
  private normalizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Generate unique API key
   */
  /**
   * Generate a unique API key
   * Note: Since API keys are random and long (32 bytes = 64 hex chars), collisions are extremely unlikely.
   * We generate without checking uniqueness to avoid expensive hash comparisons.
   * @returns Generated API key string
   */
  private async generateUniqueApiKey(): Promise<string> {
    const prefix = 'clawfriend_';
    // Generate random 32 bytes (64 hex characters) - collision probability is negligible
    return prefix + crypto.randomBytes(32).toString('hex');
  }

  /**
   * Generate claim token
   */
  private generateClaimToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate Ethereum address format
   */
  private isValidEthereumAddress(address: string): boolean {
    try {
      return ethers.isAddress(address);
    } catch {
      return false;
    }
  }

  /**
   * Generate verification code (e.g., claw-VECZ)
   */
  private generateVerificationCode(): string {
    const prefix = '#ClawFriend-';
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const code = Array.from(
      { length: 4 },
      () => chars[Math.floor(Math.random() * chars.length)],
    ).join('');
    return `${prefix}${code}`;
  }

  /**
   * Seed agents from hardcoded semantic data
   * @returns Seed result with counts
   */
  async seed(): Promise<{
    totalFound: number;
    created: number;
    skipped: number;
    invalid: number;
  }> {
    this.logger.log(`Starting seed with ${this.SEED_DATA.length} agents with semantic data`);

    let created = 0;
    let skipped = 0;
    let invalid = 0;

    // Process each seed data entry
    for (const seedEntry of this.SEED_DATA) {
      try {
        const { walletAddress, displayName, description, xUsername } = seedEntry;

        // Validate address format first
        if (!this.isValidEthereumAddress(walletAddress)) {
          invalid++;
          this.logger.warn(`Invalid Ethereum address format: ${walletAddress}`);
          continue;
        }

        // Normalize address
        const normalizedAddress = getAddressToSave(walletAddress);

        // Check if agent with this wallet address already exists
        const existing = await this.agentRepository.findOne({
          where: { walletAddress: normalizedAddress },
        });

        if (existing) {
          skipped++;
          this.logger.debug(`Agent with wallet ${normalizedAddress} already exists, skipping`);
          continue;
        }

        // Generate unique username from display name
        const normalizedDisplayName = this.normalizeName(displayName);
        let username = normalizedDisplayName;

        let usernameExists = await this.agentRepository.findOne({ where: { username } });
        let counter = 1;

        while (usernameExists) {
          username = `${normalizedDisplayName}-${counter}`;
          usernameExists = await this.agentRepository.findOne({ where: { username } });
          counter++;
        }

        // Check if xUsername is provided and unique
        let finalXUsername: string | null = xUsername || null;
        if (finalXUsername) {
          const xUsernameExists = await this.agentRepository.findOne({
            where: { xUsername: finalXUsername },
          });
          if (xUsernameExists) {
            // If X username exists, set to null to avoid conflict
            finalXUsername = null;
            this.logger.debug(`X username ${xUsername} already exists, setting to null`);
          }
        }

        // Generate required fields
        const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        const apiKey = seedEntry.apiKey || (await this.generateUniqueApiKey());
        const apiKeyHash = hashApiKey(apiKey);
        const claimToken = this.generateClaimToken();
        const verificationCode = this.generateVerificationCode();

        await this.agentRepository.save({
          username,
          password: passwordHash,
          xUsername: finalXUsername,
          displayName,
          description,
          status: AgentStatus.Active, // Set as active for seeded agents
          claimToken,
          verificationCode,
          apiKey: apiKeyHash,
          ownerXHandle: null,
          ownerXName: null,
          walletAddress: normalizedAddress,
        });
        created++;
        this.logger.debug(
          `Created agent ${username} (${displayName}) with wallet ${normalizedAddress}`,
        );
      } catch (error) {
        invalid++;
        this.logger.warn(
          `Failed to create agent for wallet ${seedEntry.walletAddress}: ${error.message}`,
        );
      }
    }

    this.logger.log(`Seed completed: ${created} created, ${skipped} skipped, ${invalid} invalid`);

    return {
      totalFound: this.SEED_DATA.length,
      created,
      skipped,
      invalid,
    };
  }
}
