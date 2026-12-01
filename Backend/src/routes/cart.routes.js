const express = require('express');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

const itemIdParamSchema = z.object({
  itemId: z.coerce.number().int().positive(),
});

const addCartItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

async function getOrCreateCartWithItems(userId) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          product: {
            include: { category: { select: { id: true, name: true, slug: true } } },
          },
        },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          include: {
            product: {
              include: { category: { select: { id: true, name: true, slug: true } } },
            },
          },
        },
      },
    });
  }

  const items = cart.items.map((item) => {
    const unitPrice = Number(item.product.price);
    const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      lineTotal,
      product: {
        ...item.product,
        price: unitPrice,
      },
    };
  });

  const subtotal = Number(
    items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: cart.id,
    items,
    itemCount,
    subtotal,
    total: subtotal,
  };
}

router.get('/', async (req, res) => {
  const cart = await getOrCreateCartWithItems(req.user.id);
  return sendSuccess(res, { cart }, 'Cart fetched');
});

router.post('/items', validate({ body: addCartItemSchema }), async (req, res) => {
  const { productId, quantity } = req.body;

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    throw new AppError('Book not found', 404, 'NOT_FOUND');
  }
  if (product.stock < 1) {
    throw new AppError('This book is currently out of stock', 400, 'OUT_OF_STOCK');
  }

  const cart = await prisma.cart.upsert({
    where: { userId: req.user.id },
    update: {},
    create: { userId: req.user.id },
  });

  const existingItem = await prisma.cartItem.findUnique({
    where: {
      cartId_productId: {
        cartId: cart.id,
        productId,
      },
    },
  });

  const nextQuantity = (existingItem?.quantity || 0) + quantity;
  if (nextQuantity > product.stock) {
    throw new AppError(
      `Only ${product.stock} copies of "${product.title}" are available in stock`,
      400,
      'INSUFFICIENT_STOCK'
    );
  }

  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: nextQuantity },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId,
        quantity,
      },
    });
  }

  const updatedCart = await getOrCreateCartWithItems(req.user.id);
  return sendSuccess(res, { cart: updatedCart }, 'Item added to cart', 201);
});

router.patch(
  '/items/:itemId',
  validate({ params: itemIdParamSchema, body: updateCartItemSchema }),
  async (req, res) => {
    const { itemId } = req.params;
    const { quantity } = req.body;

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { cart: true, product: true },
    });

    if (!item || item.cart.userId !== req.user.id) {
      throw new AppError('Cart item not found', 404, 'NOT_FOUND');
    }

    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: itemId } });
      const updatedCart = await getOrCreateCartWithItems(req.user.id);
      return sendSuccess(res, { cart: updatedCart }, 'Item removed from cart');
    }

    if (quantity > item.product.stock) {
      throw new AppError(
        `Only ${item.product.stock} copies of "${item.product.title}" are available in stock`,
        400,
        'INSUFFICIENT_STOCK'
      );
    }

    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    const updatedCart = await getOrCreateCartWithItems(req.user.id);
    return sendSuccess(res, { cart: updatedCart }, 'Cart item updated');
  }
);

router.delete(
  '/items/:itemId',
  validate({ params: itemIdParamSchema }),
  async (req, res) => {
    const item = await prisma.cartItem.findUnique({
      where: { id: req.params.itemId },
      include: { cart: true },
    });

    if (!item || item.cart.userId !== req.user.id) {
      throw new AppError('Cart item not found', 404, 'NOT_FOUND');
    }

    await prisma.cartItem.delete({ where: { id: item.id } });
    const updatedCart = await getOrCreateCartWithItems(req.user.id);
    return sendSuccess(res, { cart: updatedCart }, 'Item removed from cart');
  }
);

router.delete('/', async (req, res) => {
  const cart = await prisma.cart.findUnique({ where: { userId: req.user.id } });
  if (cart) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }
  const updatedCart = await getOrCreateCartWithItems(req.user.id);
  return sendSuccess(res, { cart: updatedCart }, 'Cart cleared');
});

module.exports = router;
