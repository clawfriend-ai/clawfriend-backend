import { BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import { getAddressToSave, EVM_ADDRESS_PATTERN } from './wallet-address.util';

/**
 * Wallet address header keys
 */
export enum EWalletAddressHeader {
  WALLET_ADDRESS = 'x-wallet-address',
  OWNER_WALLET_ADDRESS = 'x-owner-wallet-address',
}

/**
 * Extracts and normalizes wallet address from wallet address header
 * Validates EVM address format and normalizes to lowercase if valid EVM format
 * @param request - Express request object
 * @param required - Whether the header is required (default: false)
 * @param headerKey - Header key to extract address from (default: WalletAddressHeader.WALLET_ADDRESS)
 * @returns Normalized wallet address string if present and valid, undefined if optional and missing
 * @throws BadRequestException if required=true and header is missing or invalid format
 *
 * @example
 * // Extract proxy wallet address (default)
 * extractWalletAddressFromHeader(request, true);
 *
 * @example
 * // Extract Proxy wallet address
 * extractWalletAddressFromHeader(request, true, WalletAddressHeader.OWNER_WALLET_ADDRESS);
 */
export function extractWalletAddressFromHeader(
  request: Request,
  required: boolean = false,
  headerKey: EWalletAddressHeader = EWalletAddressHeader.WALLET_ADDRESS,
): string | undefined {
  const walletAddress = request.headers[headerKey] as string | undefined;

  if (!walletAddress) {
    if (required) {
      throw new BadRequestException(`Missing ${headerKey} header`);
    }
    return undefined;
  }

  // Validate EVM format
  if (!EVM_ADDRESS_PATTERN.test(walletAddress)) {
    throw new BadRequestException('Invalid EVM wallet address format');
  }

  // Normalize (only if EVM format)
  return getAddressToSave(walletAddress);
}
