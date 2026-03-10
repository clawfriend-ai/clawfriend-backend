import { ethers } from 'ethers';

export const ONE_BNB = 10n ** 18n;

/**
 * Price for amount shares at given supply. Mirrors ClawFriendV1.getPrice(supply, amount).
 */
export function getPrice(supply: bigint, amount: bigint): bigint {
  const sum1 = supply === 0n ? 0n : ((supply - 1n) * supply * (2n * (supply - 1n) + 1n)) / 6n;
  const sum2 =
    supply === 0n && amount === 1n
      ? 0n
      : ((supply - 1n + amount) * (supply + amount) * (2n * (supply - 1n + amount) + 1n)) / 6n;
  const summation = sum2 - sum1;
  return (summation * ONE_BNB) / 16000n;
}

/**
 * Current price in BNB (18-decimal string) for 1 share at the given supply.
 */
export function getCurrentPriceInBnb(supply: number): string {
  const supplyBigInt = supply < 0 ? 0n : BigInt(supply);
  const wei = getPrice(supplyBigInt, 1n);
  return ethers.formatEther(wei);
}
