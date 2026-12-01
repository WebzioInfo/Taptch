import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { RazorpayWebhookController } from './razorpay-webhook.controller';
import { CouponsModule } from '../coupons/coupons.module';
import { ShippingModule } from '../shipping/shipping.module';

@Module({
  imports: [CouponsModule, ShippingModule],
  controllers: [OrdersController, RazorpayWebhookController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule { }

