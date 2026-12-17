import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod/v3';
import { Public } from '../../common/decorators/public.decorator';
import { parseWithZod } from '../../common/validation/zod-validate';
import { CouponsService } from './coupons.service';

const validateCouponSchema = z.object({
  code: z.string().min(1, 'Invalid coupon code.'),
  subtotal: z.number().nonnegative(),
});

@ApiTags('Coupons')
@Controller('api/v1/coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Public()
  @Post('validate')
  @ApiOperation({ summary: 'Validate a coupon code against an order subtotal' })
  async validateCoupon(@Body() body: unknown) {
    const parsed = parseWithZod(validateCouponSchema, body);
    if (!parsed.code.trim()) {
      throw new BadRequestException('Invalid coupon code.');
    }
    return this.couponsService.validateCouponForSubtotal(parsed.code, parsed.subtotal);
  }
}
