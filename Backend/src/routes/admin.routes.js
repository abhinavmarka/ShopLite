const express = require('express');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess, getPagination, buildPaginationMeta } = require('../utils/apiResponse');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const orderStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
});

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

router.get('/stats', async (req, res) => {
  const [
    totalProducts,
    totalCategories,
    totalCustomers,
    totalOrders,
    revenueAgg,
    ordersByStatus,
    lowStockBooks,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.category.count(),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.count(),
    prisma.order.aggregate({
      where: { status: { not: 'CANCELLED' } },
      _sum: { total: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.product.findMany({
      where: { stock: { lte: 5 } },
      orderBy: { stock: 'asc' },
      take: 10,
      select: { id: true, title: true, author: true, stock: true },
    }),
  ]);

  const statusBreakdown = ordersByStatus.reduce((acc, row) => {
    acc[row.status] = row._count._all;
    return acc;
  }, {});

  return sendSuccess(
    res,
    {
      stats: {
        totalProducts,
        totalCategories,
        totalCustomers,
        totalOrders,
        totalRevenue: Number(revenueAgg._sum.total || 0),
        statusBreakdown,
        lowStockBooks,
      },
    },
    'Admin stats fetched'
  );
});

router.get('/orders', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 15);
  const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';

  const where = {};
  if (status && status !== 'ALL') {
    where.status = status;
  }

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
      },
    }),
  ]);

  return sendSuccess(
    res,
    { orders: orders.map(formatOrder) },
    'All orders fetched',
    200,
    buildPaginationMeta(page, limit, total)
  );
});

router.patch(
  '/orders/:id/status',
  validate({ params: idParamSchema, body: orderStatusSchema }),
  async (req, res) => {
    const { status: nextStatus } = req.body;

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: req.params.id },
        include: { items: true },
      });

      if (!existing) {
        throw new AppError('Order not found', 404, 'NOT_FOUND');
      }

      if (existing.status === 'CANCELLED' && nextStatus !== 'CANCELLED') {
        throw new AppError('Cancelled orders cannot be reopened', 400, 'INVALID_STATUS_TRANSITION');
      }

      if (nextStatus === 'CANCELLED' && existing.status !== 'CANCELLED') {
        for (const item of existing.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.order.update({
        where: { id: existing.id },
        data: { status: nextStatus },
        include: {
          user: { select: { id: true, name: true, email: true } },
          items: true,
        },
      });
    });

    return sendSuccess(res, { order: formatOrder(updatedOrder) }, 'Order status updated');
  }
);

router.get('/customers', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, 15);
  const where = { role: 'CUSTOMER' };

  const [total, customers] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    }),
  ]);

  return sendSuccess(
    res,
    { customers },
    'Customers fetched',
    200,
    buildPaginationMeta(page, limit, total)
  );
});

module.exports = router;
