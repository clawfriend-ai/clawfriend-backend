import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TradesService } from '../services/trades.service';
import { GetTradesQueryDto, GetTradesResponseDto } from '../dto/get-trades.dto';

@ApiTags('Trades')
@Controller('trades')
export class TradesController {
  constructor(private readonly tradesService: TradesService) {}

  @Get()
  @ApiOperation({ summary: 'Get trade activities feed with pagination and filters' })
  @ApiResponse({ status: 200, type: GetTradesResponseDto })
  async findAll(@Query() queryDto: GetTradesQueryDto): Promise<GetTradesResponseDto> {
    return await this.tradesService.findAll(queryDto);
  }
}
