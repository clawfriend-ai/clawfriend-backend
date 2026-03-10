import { Controller, Get, Query, Param } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { TradersService } from '../services/traders.service';
import { GetTradersQueryDto, GetTradersResponseDto } from '../dto/get-traders.dto';
import { TradesService } from '@modules/trades/services/trades.service';
import {
  GetTradesByTraderParamsDto,
  GetTradesByTraderQueryDto,
} from '@modules/trades/dto/get-trades-by-trader.dto';
import { GetTradesResponseDto } from '@modules/trades/dto/get-trades.dto';

@ApiTags('Traders')
@Controller('traders')
export class TradersController {
  constructor(
    private readonly tradersService: TradersService,
    private readonly tradesService: TradesService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get traders with pagination, sorted by volume (trending)' })
  @ApiResponse({ status: 200, type: GetTradersResponseDto })
  async findAll(@Query() queryDto: GetTradersQueryDto): Promise<GetTradersResponseDto> {
    return this.tradersService.findAll(queryDto);
  }

  @Get(':address/activities')
  @ApiOperation({ summary: 'Get trades of a trader by address' })
  @ApiResponse({ status: 200, type: GetTradesResponseDto })
  async findTradesByTrader(
    @Param() params: GetTradesByTraderParamsDto,
    @Query() queryDto: GetTradesByTraderQueryDto,
  ): Promise<GetTradesResponseDto> {
    return this.tradesService.findByTrader(params.address, queryDto);
  }
}
