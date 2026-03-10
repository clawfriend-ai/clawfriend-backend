import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ClawFriendService } from '../services/claw-friend.service';
import { GetQuoteQueryDto, GetQuoteResponseDto } from '../dto/get-quote.dto';
import { GetTransferQueryDto, GetTransferResponseDto } from '../dto/get-transfer.dto';
import { GetSharesQueryDto, GetSharesResponseDto } from '../dto/get-shares.dto';

@ApiTags('Get Share Price')
@Controller('share')
export class ClawFriendController {
  constructor(private readonly clawFriendService: ClawFriendService) {}

  @Get()
  @ApiOperation({
    summary: 'List shares by supply range',
    description:
      'Returns paginated subjects (shares) with supply between minSupply and maxSupply (inclusive). Sort by supply ASC or DESC. Uses page and limit for pagination.',
  })
  @ApiResponse({ status: 200, type: GetSharesResponseDto })
  async getShares(@Query() query: GetSharesQueryDto): Promise<GetSharesResponseDto> {
    return this.clawFriendService.getShares(query);
  }

  @Get('quote')
  @ApiOperation({
    summary: 'Get quote for buying or selling shares',
    description:
      'Returns price and fee info. If wallet_address is provided, also returns a transaction to sign and send.',
  })
  @ApiResponse({ status: 200, type: GetQuoteResponseDto })
  async getQuote(@Query() query: GetQuoteQueryDto): Promise<GetQuoteResponseDto> {
    return this.clawFriendService.getQuote(query);
  }

  @Get('transfer')
  @ApiOperation({
    summary: 'Get transfer transaction for sharing shares',
    description:
      'Returns a transaction to transfer shares to another address. Requires wallet_address. No BNB value.',
  })
  @ApiResponse({ status: 200, type: GetTransferResponseDto })
  async getTransfer(@Query() query: GetTransferQueryDto): Promise<GetTransferResponseDto> {
    return this.clawFriendService.getTransfer(query);
  }
}
