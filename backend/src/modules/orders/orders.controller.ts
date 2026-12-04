import { Controller, Get, Post, Param, Body, UseGuards, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentActor } from '../../common/decorators/current-user.decorator';
import { OrdersService, CreateOrderDto, VerifyPaymentDto } from './orders.service';
import { getRazorpayConfig } from './razorpay.client';
import type { ActorContext } from '../../common/types';

@ApiTags('Payments')
@Controller('api/v1/payments')
export class PaymentsConfigController {
  @Public()
  @Get('config')
  @ApiOperation({ summary: 'Get active Razorpay mode and public keyId' })
  getPaymentConfig() {
    const { mode, keyId } = getRazorpayConfig();
    return { mode, keyId };
  }
}

@ApiTags('Orders')
@Controller('api/v1/orders')
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(private ordersService: OrdersService) { }

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List user card orders' })
  async getMyOrders(@CurrentActor() actor: ActorContext) {
    return this.ordersService.findAllForActor(actor);
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get single card order with tracking timeline' })
  async getOrderById(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.ordersService.findOneForActor(id, actor);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create card order request' })
  async createOrder(@CurrentActor() actor: ActorContext, @Body() body: CreateOrderDto) {
    return this.ordersService.createOrder(actor, body);
  }

  @Get(':id/payment-status')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authoritative payment status (with Razorpay reconciliation)' })
  async getPaymentStatus(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.ordersService.getAuthoritativePaymentStatus(id, actor);
  }

  @Post(':id/retry-razorpay')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Safely retry Razorpay payment on an existing pending order' })
  async retryRazorpay(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.ordersService.retryRazorpayOrder(id, actor);
  }

  @Post(':id/verify-payment')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify payment authorization (Razorpay / UPI test simulation)' })
  async verifyPayment(
    @Param('id') id: string,
    @CurrentActor() actor: ActorContext,
    @Body() body: VerifyPaymentDto,
  ) {
    return this.ordersService.verifyPayment(id, actor, body);
  }

  @Post(':id/simulate-payment')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Simulate payment outcome in development/test mode' })
  async simulatePayment(
    @Param('id') id: string,
    @CurrentActor() actor: ActorContext,
    @Body() body: { outcome: 'success' | 'failed' | 'cancelled' | 'pending' },
  ) {
    return this.ordersService.simulatePayment(id, actor, body?.outcome || 'success');
  }

  @Post(':id/cancel-payment')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel an unpaid/dismissed Razorpay payment attempt' })
  async cancelPayment(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.ordersService.cancelPayment(id, actor);
  }

  @Get(':id/invoice')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get or issue tax invoice data and A4 HTML for an order' })
  async getOrderInvoice(@Param('id') id: string, @CurrentActor() actor: ActorContext) {
    return this.ordersService.getOrderInvoiceForActor(id, actor);
  }

  @Get(':id/invoice.pdf')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download A4 tax invoice PDF for an order' })
  async downloadOrderInvoicePdf(
    @Param('id') id: string,
    @CurrentActor() actor: ActorContext,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.ordersService.getOrderInvoicePdfForActor(id, actor);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  }

  @Post(':id/cancel')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel eligible card order and initiate automatic Razorpay refund if paid' })
  async cancelOrder(
    @Param('id') id: string,
    @CurrentActor() actor: ActorContext,
    @Body() body: { reason?: string; note?: string },
  ) {
    return this.ordersService.cancelOrder(id, actor, body?.reason, body?.note);
  }
}

