import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ShippingService } from './shipping.service';

@ApiTags('Shipping')
@Controller('api/v1/shipping')
export class ShippingController {
  constructor(private readonly shippingService: ShippingService) {}

  @Public()
  @Get('settings')
  @ApiOperation({ summary: 'Get active public shipping & delivery configuration' })
  async getPublicSettings() {
    return this.shippingService.getPublicSettings();
  }
}
