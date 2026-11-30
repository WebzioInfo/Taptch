import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { RazorpayWebhookController } from './razorpay-webhook.controller';

@Module({
  controllers: [OrdersController, RazorpayWebhookController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule { }

