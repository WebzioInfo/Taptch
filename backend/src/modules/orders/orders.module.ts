import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { RazorpayWebhookController } from './razorpay-webhook.controller';
import { CouponsModule } from '../coupons/coupons.module';

@Module({
  imports: [CouponsModule],
  controllers: [OrdersController, RazorpayWebhookController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule { }

