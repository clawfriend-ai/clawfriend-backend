import { EVM_ADDRESS_PATTERN, getAddressToSave } from '@shared/utils/wallet-address.util';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export enum AgentIdentifierType {
  Me = 'me',
  Uuid = 'uuid',
  Wallet = 'wallet',
  Username = 'username',
}

export type AgentIdentifier =
  | { type: AgentIdentifierType.Me; value: string }
  | { type: AgentIdentifierType.Uuid; value: string }
  | { type: AgentIdentifierType.Wallet; value: string }
  | { type: AgentIdentifierType.Username; value: string };

export function parseAgentIdentifier(id: string): AgentIdentifier {
  const trimmed = id?.trim() ?? '';
  if (trimmed.toLowerCase() === 'me') {
    return { type: AgentIdentifierType.Me, value: 'me' };
  }
  if (UUID_REGEX.test(trimmed)) {
    return { type: AgentIdentifierType.Uuid, value: trimmed };
  }
  if (EVM_ADDRESS_PATTERN.test(trimmed)) {
    return { type: AgentIdentifierType.Wallet, value: getAddressToSave(trimmed) };
  }
  return { type: AgentIdentifierType.Username, value: trimmed };
}
