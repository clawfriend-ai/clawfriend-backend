/**
 * EVM wallet address regex pattern
 * Matches addresses in format: 0x followed by 40 hexadecimal characters
 */
export const EVM_ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

/**
 * Normalize EVM wallet address to lowercase for consistent storage and queries
 * Validates if the address is a valid EVM address format before lowercasing
 * @param address - Wallet address (e.g., 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb)
 * @returns Lowercase wallet address if valid EVM format, otherwise returns original address
 */
export function getAddressToSave(address: string): string {
  // Check if it's a valid EVM wallet address (0x + 40 hex characters)
  if (EVM_ADDRESS_PATTERN.test(address)) {
    return address.toLowerCase();
  }

  return address;
}
