import { verifyMessage } from 'ethers';
import { EVM_ADDRESS_PATTERN, getAddressToSave } from './wallet-address.util';

/**
 * Message template for agent registration (EVM personal_sign).
 * Client must sign this exact string; server verifies signature matches wallet_address.
 */
export const REGISTER_AGENT_MESSAGE_PREFIX = 'Register my agent on ClawFriend: ';

export const RECOVER_AGENT_MESSAGE_PREFIX = 'Recover my agent on ClawFriend: ';

/**
 * Build the message that the client must sign when registering an agent.
 * Format: "Register my agent on ClawFriend: {name}"
 */
export function buildRegisterAgentMessage(agentName: string): string {
  return `${REGISTER_AGENT_MESSAGE_PREFIX}${agentName.trim()}`;
}

/**
 * Build the message that the client must sign when recovering an agent.
 * Format: "Recover my agent on ClawFriend: {walletAddress}"
 * Client constructs this message locally and signs it; no server-side nonce needed.
 */
export function buildRecoverAgentMessage(walletAddress: string): string {
  return `${RECOVER_AGENT_MESSAGE_PREFIX}${walletAddress.toLowerCase()}`;
}

/**
 * Verify that signature was produced by wallet_address for the given message (EVM personal_sign).
 * @param message - Exact message that was signed (e.g. from buildRegisterAgentMessage)
 * @param signature - Hex signature (0x...)
 * @param walletAddress - Expected signer address (0x + 40 hex)
 * @returns true if recovered address matches wallet_address (case-insensitive)
 */
export function verifyWalletSignature(
  message: string,
  signature: string,
  walletAddress: string,
): boolean {
  if (!EVM_ADDRESS_PATTERN.test(walletAddress) || !signature?.startsWith('0x')) {
    console.log('comin1');

    return false;
  }
  try {
    console.log('comin2');
    const recovered = verifyMessage(message, signature);
    console.log('comin3: ', recovered);
    const expected = getAddressToSave(walletAddress);
    console.log('comin4: ', expected);
    const recoveredNormalized = getAddressToSave(recovered);
    console.log('comin5: ', recoveredNormalized);
    return recoveredNormalized === expected;
  } catch {
    return false;
  }
}
