const WEI_PER_BNB = 1e18;

export function weiToBnb(wei: string): number {
  return Number(BigInt(wei)) / WEI_PER_BNB;
}

export function weiToUsd(wei: string, bnbPriceUsd: number): number {
  return weiToBnb(wei) * bnbPriceUsd;
}
