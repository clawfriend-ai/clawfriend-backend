import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PriceService } from '../services/price.service';
import { GetPriceBnbResponseDto } from '../dto/get-price-bnb.dto';

@ApiTags('Price')
@Controller('price')
export class PriceController {
  constructor(private readonly priceService: PriceService) {}

  @Get('bnb')
  @ApiOperation({ summary: 'Get current BNB price in USD (CoinGecko, cached ~15 min)' })
  @ApiResponse({ status: 200, type: GetPriceBnbResponseDto })
  async getPriceBnb(): Promise<GetPriceBnbResponseDto> {
    return this.priceService.getPriceBnb();
  }
}
