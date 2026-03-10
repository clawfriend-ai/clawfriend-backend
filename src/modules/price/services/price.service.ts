import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { CACHE_KEYS, CACHE_TTL } from '@shared/constants/cache-keys.constant';
import { GetPriceBnbResponseDto } from '../dto/get-price-bnb.dto';
import { PriceErrors } from '../errors/price.errors';

const COINGECKO_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=binancecoin&vs_currencies=usd&include_last_updated_at=true';

interface CoinGeckoBnbPrice {
  binancecoin?: {
    usd?: number;
    last_updated_at?: number;
  };
}

@Injectable()
export class PriceService {
  private readonly logger = new Logger(PriceService.name);

  constructor(private readonly cacheService: CacheService) {}

  async getPriceBnb(): Promise<GetPriceBnbResponseDto> {
    const cacheKey = CACHE_KEYS.PRICE_BNB();
    const cached = await this.cacheService.get<GetPriceBnbResponseDto>(cacheKey);
    if (cached && typeof cached.priceUsd === 'number') {
      this.logger.log('Cache hit: returning cached BNB price');
      return cached;
    }

    this.logger.log('Cache miss: fetching BNB price from CoinGecko');
    const dto = await this.fetchFromCoinGecko();
    await this.cacheService.set(cacheKey, dto, CACHE_TTL.PRICE_BNB);
    return dto;
  }

  private async fetchFromCoinGecko(): Promise<GetPriceBnbResponseDto> {
    try {
      const { data } = await axios.get<CoinGeckoBnbPrice>(COINGECKO_URL, {
        timeout: 10_000,
      });
      const bnb = data?.binancecoin;
      const priceUsd = bnb?.usd;
      if (priceUsd == null || typeof priceUsd !== 'number') {
        throw PriceErrors.fetchFailed('Invalid or missing price in response');
      }
      const dto = new GetPriceBnbResponseDto();
      dto.priceUsd = priceUsd;
      if (typeof bnb.last_updated_at === 'number') {
        dto.lastUpdatedAt = bnb.last_updated_at;
      }
      return dto;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`CoinGecko request failed: ${message}`);
      throw PriceErrors.fetchFailed(message);
    }
  }
}
