import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { TaxService } from './tax.service';

@ApiTags('Tax')
@Controller('api/v1/tax')
export class TaxController {
  constructor(private readonly taxService: TaxService) {}

  @Public()
  @Get('settings')
  @ApiOperation({ summary: 'Get active public GST / tax configuration' })
  async getPublicSettings() {
    return this.taxService.getPublicSettings();
  }
}
