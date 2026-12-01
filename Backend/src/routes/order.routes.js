const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess, getPagination, buildPaginationMeta } = require('../utils/apiResponse');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const addressPayloadSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100),
});

const createOrderSchema = z
  .object({
    addressId: z.coerce.number().int().positive().optional(),
    address: addressPayloadSchema.optional(),
    paymentMethod: z.enum(['CASH_ON_DELIVERY']).default('CASH_ON_DELIVERY'),
  })
  .refine((data) => Boolean(data.addressId || data.address), {
    message: 'Provide either an addressId or a delivery address object',
  });

const CANCELLABLE_STATUSES = new Set(['PENDING', 'CONFIRMED']);

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SHP-${datePart}-${randomPart}`;
}

function formatOrder(order) {
  return {
    ...order,
    subtotal: Number(order.subtotal),
    shippingCost: Number(order.shippingCost),
    total: Number(order.total),
    items: (order.items || []).map((item) => ({
      ...item,
      unitPrice: Number(item.unitPrice),
    })),
  };
}

router.post('/', validate({ body: createOrderSchema }), async (req, res) => {
  const { addressId, address, paymentMethod } = req.body;

  let resolvedAddress = address;
  if (addressId) {
    const saved = await prisma.address.findUnique({ where: { id: addressId } });
    if (!saved || saved.userId !== req.user.id) {
      throw new AppError('Saved delivery address not found', 404, 'ADDRESS_NOT_FOUND');
    }
    resolvedAddress = saved;
  }

  const order = await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId: req.user.id },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new AppError('Your shopping cart is empty', 400, 'EMPTY_CART');
    }

    let subtotal = 0;
    const orderItemsData = [];

    for (const item of cart.items) {
      const updated = await tx.product.updateMany({
        where: {
          id: item.productId,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (updated.count === 0) {
        throw new AppError(
          `Insufficient stock for "${item.product.title}"`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      const unitPrice = Number(item.product.price);
      subtotal += unitPrice * item.quantity;

      orderItemsData.push({
        productId: item.productId,
        title: item.product.title,
        unitPrice,
        quantity: item.quantity,
      });
    }

    const roundedSubtotal = Number(subtotal.toFixed(2));
    const shippingCost = 0;
    const total = Number((roundedSubtotal + shippingCost).toFixed(2));

    const createdOrder = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId: req.user.id,
        status: 'PENDING',
        paymentMethod,
        subtotal: roundedSubtotal,
        shippingCost,
        total,
        shippingName: resolvedAddress.fullName,
        shippingPhone: resolvedAddress.phone,
        shippingLine1: resolvedAddress.line1,
        shippingLine2: resolvedAddress.line2 || null,
        shippingCity: resolvedAddress.city,
        shippingState: resolvedAddress.state,
        shippingPostalCode: resolvedAddress.postalCode,
        shippingCountry: resolvedAddress.country,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
      },
    });

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return createdOrder;
  });

  return sendSuccess(res, { order: formatOrder(order) }, 'Order placed successfully', 201);
});

router.get('/', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 10);
  const where = { userId: req.user.id };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        items: true,
      },
    }),
  ]);

  return sendSuccess(
    res,
    { orders: orders.map(formatOrder) },
    'Orders fetched',
    200,
    buildPaginationMeta(page, limit, total)
  );
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      items: {
        include: {
          product: {
            select: { id: true, author: true, coverColor: true, slug: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404, 'NOT_FOUND');
  }

  if (order.userId !== req.user.id && req.user.role !== 'ADMIN') {
    throw new AppError('You do not have permission to view this order', 403, 'FORBIDDEN');
  }

  return sendSuccess(res, { order: formatOrder(order) }, 'Order fetched');
});

router.patch('/:id/cancel', validate({ params: idParamSchema }), async (req, res) => {
  const cancelledOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'NOT_FOUND');
    }

    if (order.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('You do not have permission to cancel this order', 403, 'FORBIDDEN');
    }

    if (!CANCELLABLE_STATUSES.has(order.status)) {
      throw new AppError(
        `Orders with status "${order.status}" cannot be cancelled`,
        400,
        'ORDER_NOT_CANCELLABLE'
      );
    }

    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    return tx.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' },
      include: { items: true },
    });
  });

  return sendSuccess(res, { order: formatOrder(cancelledOrder) }, 'Order cancelled');
});

module.exports = router;
