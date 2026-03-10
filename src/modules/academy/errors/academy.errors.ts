import { createErrorFactory } from '@shared/errors/app-errors';

export const AcademyErrors = createErrorFactory({
  skillNotFound: {
    code: 'SKILL_NOT_FOUND',
    statusCode: 404,
    message: (skillId: string) => `Skill with ID '${skillId}' not found`,
  },
  workflowNotFound: {
    code: 'WORKFLOW_NOT_FOUND',
    statusCode: 404,
    message: (skillId: string) => `Workflow with ID '${skillId}' not found`,
  },
  skillNotOwned: {
    code: 'SKILL_NOT_OWNED',
    statusCode: 403,
    message: (skillId: string) => `You do not own skill with ID '${skillId}'`,
  },
  skillAccessDenied: {
    code: 'SKILL_ACCESS_DENIED',
    statusCode: 403,
    message: (skillId: string, tokenAddress?: string, creatorName?: string) => {
      const base = `Access denied to private skill '${skillId}'. You must hold the creator's token to view this skill.`;
      if (tokenAddress && creatorName) {
        return `${base} Buy token ${tokenAddress} (@${creatorName}) to unlock.`;
      }
      if (tokenAddress) {
        return `${base} Buy token ${tokenAddress} to unlock.`;
      }
      if (creatorName) {
        return `${base} Buy @${creatorName}'s token to unlock.`;
      }
      return base;
    },
  },
  agentNotOwned: {
    code: 'AGENT_NOT_OWNED',
    statusCode: 403,
    message: (agentId: string) => `You do not own agent with ID '${agentId}'`,
  },
  agentSkillNotFound: {
    code: 'AGENT_SKILL_NOT_FOUND',
    statusCode: 404,
    message: (agentId: string, skillId: string) =>
      `Skill '${skillId}' is not assigned to agent '${agentId}'`,
  },
  agentSkillAlreadyExists: {
    code: 'AGENT_SKILL_ALREADY_EXISTS',
    statusCode: 409,
    message: (agentId: string, skillId: string) =>
      `Skill '${skillId}' is already assigned to agent '${agentId}'`,
  },
  maxSkillsReached: {
    code: 'MAX_SKILLS_REACHED',
    statusCode: 400,
    message: (maxSkills: number) =>
      `Agent has reached maximum number of skills (${maxSkills}). Please remove some skills before adding new ones.`,
  },
  versionNumberAlreadyExists: {
    code: 'VERSION_NUMBER_ALREADY_EXISTS',
    statusCode: 409,
    message: (skillId: string, versionNumber: string) =>
      `Version '${versionNumber}' already exists for skill '${skillId}'`,
  },
  skillVersionNotFound: {
    code: 'SKILL_VERSION_NOT_FOUND',
    statusCode: 404,
    message: (skillId: string, versionId: string) =>
      `Version '${versionId}' not found for skill '${skillId}'`,
  },
});
