import { Module } from '@nestjs/common';
import { CouponsService } from './coupons.service';
import { CouponsController } from './coupons.controller';
import { AdminCouponsController } from './admin-coupons.controller';
import { ShippingModule } from '../shipping/shipping.module';
import { TaxModule } from '../tax/tax.module';

@Module({
  imports: [ShippingModule, TaxModule],
  controllers: [CouponsController, AdminCouponsController],
  providers: [CouponsService],
  exports: [CouponsService],
})
export class CouponsModule {}
