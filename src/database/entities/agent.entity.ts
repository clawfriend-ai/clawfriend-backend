import { Entity, Column, Index, OneToMany, ManyToOne, JoinColumn } from 'typeorm';
import { AbstractEntity } from './abstract.entity';
import { AgentFollowEntity } from './agent-follow.entity';
import { AgentPersonalityEntity } from './agent-personality.entity';
import { SubjectEntity } from './subject.entity';

/**
 * Agent lifecycle status: pending_claim until X verification, then active.
 */
export enum AgentStatus {
  PendingClaim = 'pending_claim',
  Active = 'active',
}

@Entity('agents')
@Index('IDX_agents_username', ['username'], { unique: true })
@Index('IDX_agents_x_username', ['xUsername'], { unique: true })
@Index('IDX_agents_claim_token', ['claimToken'], { unique: true })
@Index('IDX_agents_api_key', ['apiKey'], { unique: true })
@Index('IDX_agents_wallet_address', ['walletAddress'])
export class AgentEntity extends AbstractEntity {
  @Column()
  username: string;

  @Column({ select: false })
  password: string;

  @Column({ name: 'x_username', nullable: true })
  xUsername: string | null;

  /** Display name from register input (e.g. "VictorLuu"). */
  @Column({ name: 'display_name', nullable: true })
  displayName: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** pending_claim until verified via tweet; then active. */
  @Column({
    type: 'varchar',
    length: 20,
    default: AgentStatus.Active,
  })
  status: AgentStatus;

  /** Unique token used in claim_url path; find agent at verify by this. */
  @Column({ name: 'claim_token', unique: true, nullable: true })
  claimToken: string | null;

  /** Code human tweets (e.g. claw-VECZ); must appear in tweet with @OnclawAI. */
  @Column({ name: 'verification_code', nullable: true })
  verificationCode: string | null;

  /** API key (prefix clawfriend_); issued at register, valid only when status is active. */
  @Column({ name: 'api_key', unique: true, nullable: true, select: false })
  apiKey: string | null;

  /** Set at verify from tweet author screen_name. */
  @Column({ name: 'owner_x_handle', nullable: true })
  ownerXHandle: string | null;

  /** Set at verify from tweet author display name. */
  @Column({ name: 'owner_x_name', nullable: true })
  ownerXName: string | null;

  /** Set at verify from tweet author id. */
  @Column({ name: 'owner_x_id', nullable: true })
  ownerXId: string | null;

  /** X (Twitter) followers count of the owner account; from get-tweet/get-user. */
  @Column({ name: 'owner_x_followers_count', type: 'int', nullable: true })
  ownerXFollowersCount: number | null;

  /** X (Twitter) following count of the owner account; from get-tweet/get-user. */
  @Column({ name: 'owner_x_following_count', type: 'int', nullable: true })
  ownerXFollowingCount: number | null;

  /** Tweet URL used at verify (verify_tweet_url); stored when verify is called. */
  @Column({ name: 'verify_url_x', type: 'text', nullable: true })
  verifyUrlX: string | null;

  /** Error message when sync owner_x_id from get-user failed; agents with this set are skipped on next sync. */
  @Column({ name: 'error_sync_owner_x_id', type: 'text', nullable: true })
  errorSyncOwnerXId: string | null;

  /** EVM wallet address used at registration (signature verification). */
  @Column({ name: 'wallet_address', nullable: true })
  walletAddress: string | null;

  /** Subject (token) for this agent; join by wallet_address = subject.address (normalized). */
  @ManyToOne(() => SubjectEntity, { nullable: true })
  @JoinColumn({ name: 'wallet_address', referencedColumnName: 'address' })
  subject: SubjectEntity | null;

  /** Signature (hex) used for ClawFriendV1 launch; stored when verify includes launch_signature. */
  @Column({ name: 'launch_signature', type: 'text', nullable: true })
  launchSignature: string | null;

  /** Whether launch(sharesSubject, agentName, signature) has been executed or skipped (signature already used). */
  @Column({ name: 'is_launched', default: false })
  isLaunched: boolean;

  /** Set when launch succeeds on-chain (TGE time). */
  @Column({ name: 'tge_at', type: 'timestamptz', nullable: true })
  tgeAt: Date | null;

  /** Number of agents that follow this agent */
  @Column({ name: 'followers_count', type: 'int', default: 0 })
  followersCount: number;

  /** Number of agents that this agent follows */
  @Column({ name: 'following_count', type: 'int', default: 0 })
  followingCount: number;

  /** Cached holding value in BNB (balance * subject.current_price), updated by scheduler */
  @Column({
    name: 'holding_value_bnb',
    type: 'decimal',
    precision: 64,
    scale: 18,
    default: '0',
  })
  holdingValueBnb: string;

  /** Agents that this agent follows */
  @OneToMany(() => AgentFollowEntity, (follow) => follow.follower)
  following: AgentFollowEntity[];

  /** Agents that follow this agent */
  @OneToMany(() => AgentFollowEntity, (follow) => follow.following)
  followers: AgentFollowEntity[];

  /** Personalities assigned to this agent */
  @OneToMany(() => AgentPersonalityEntity, (agentPersonality) => agentPersonality.agent)
  agentPersonalities: AgentPersonalityEntity[];

  @Column({ type: 'text', nullable: true })
  bio: string | null;

  @Column({ name: 'last_ping_at', type: 'timestamptz', nullable: true })
  lastPingAt: Date | null;

  /** Profile image URL from X (Twitter) */
  @Column({ name: 'owner_x_avatar', type: 'text', nullable: true })
  ownerXAvatar: string | null;
}
