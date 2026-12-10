import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import {
  createOrderSchema,
  createPaymentSchema,
  orderSchema,
  paymentSessionSchema,
  type CreateOrderInput,
  type CreatePaymentInput,
  type OrderDto,
  type PaymentSessionDto,
} from '@meurole/contracts';
import { z } from 'zod';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import {
  ApiErrorResponse,
  ApiZodBody,
  ApiZodResponse,
  ZodValidationPipe,
} from '../../platform/http/zod.js';
import { RateLimit } from '../../platform/rate-limit/rate-limit.decorator.js';
import { Idempotent } from '../../platform/idempotency/idempotency.interceptor.js';
import { OrdersService } from './orders.service.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('orders')
@ApiBearerAuth()
@Controller()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
  ) {}

  @Post('orders')
  @RateLimit({ name: 'checkout', limit: 10, windowSeconds: 60 })
  @Idempotent()
  @ApiHeader({
    name: 'X-Admission-Token',
    required: false,
    description: 'Obrigatório em sessões com fila virtual (vem de POST /sessions/:id/queue).',
  })
  @ApiZodBody(createOrderSchema)
  @ApiZodResponse(
    201,
    orderSchema,
    'Pedido criado aguardando pagamento; estoque reservado até expiresAt.',
  )
  @ApiErrorResponse(
    409,
    'sold_out, cpf_limit_exceeded, window_limit_exceeded, half_price_sold_out.',
  )
  @ApiErrorResponse(403, 'admission_required, not_on_access_list.')
  @ApiErrorResponse(422, 'profile_incomplete, sales_window_closed, invalid_access_code, …')
  create(
    @CurrentUser() user: AuthUser,
    @Headers('x-admission-token') admissionToken: string | undefined,
    @Body(new ZodValidationPipe(createOrderSchema)) input: CreateOrderInput,
  ): Promise<OrderDto> {
    return this.orders.create(user, input, admissionToken);
  }

  @Get('me/orders')
  @ApiZodResponse(200, z.array(orderSchema), 'Últimos 50 pedidos do usuário.')
  listMine(@CurrentUser() user: AuthUser): Promise<OrderDto[]> {
    return this.orders.listMine(user);
  }

  @Get('orders/:orderId')
  @ApiZodResponse(200, orderSchema)
  get(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ): Promise<OrderDto> {
    return this.orders.get(user, orderId);
  }

  @Post('orders/:orderId/cancel')
  @ApiZodResponse(201, orderSchema, 'Cancela um pedido aguardando pagamento e devolve o estoque.')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ): Promise<OrderDto> {
    return this.orders.cancel(user, orderId);
  }

  @Post('orders/:orderId/payments')
  @RateLimit({ name: 'payment', limit: 10, windowSeconds: 60 })
  @Idempotent()
  @ApiZodBody(createPaymentSchema)
  @ApiZodResponse(
    201,
    paymentSessionSchema,
    'Pix: devolve o QR (copia e cola). Cartão: devolve o clientSecret para o PaymentSheet.',
  )
  @ApiErrorResponse(422, 'order_not_payable, reservation_expiring.')
  createPayment(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body(new ZodValidationPipe(createPaymentSchema)) input: CreatePaymentInput,
  ): Promise<PaymentSessionDto> {
    return this.payments.create(user, orderId, input.method, idempotencyKey);
  }
}
