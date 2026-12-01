import { Module } from '@nestjs/common';
import { OrdersController, PaymentsConfigController } from './orders.controller';
import { OrdersService } from './orders.service';
import { RazorpayWebhookController } from './razorpay-webhook.controller';
import { CouponsModule } from '../coupons/coupons.module';
import { ShippingModule } from '../shipping/shipping.module';
import { TaxModule } from '../tax/tax.module';

@Module({
  imports: [CouponsModule, ShippingModule, TaxModule],
  controllers: [OrdersController, PaymentsConfigController, RazorpayWebhookController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule { }

