const express = require('express');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess, getPagination, buildPaginationMeta } = require('../utils/apiResponse');
const { slugify } = require('../utils/slug');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const productBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  price: z.coerce.number().positive('Price must be greater than zero'),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  categoryId: z.coerce.number().int().positive(),
  isbn: z.string().trim().max(32).optional().nullable(),
  coverColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color').optional(),
  imageUrl: z.string().trim().url().optional().nullable(),
});

const stockBodySchema = z.object({
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
});

const SORT_OPTIONS = {
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  newest: { createdAt: 'desc' },
  title_asc: { title: 'asc' },
};

function formatProduct(product) {
  return {
    ...product,
    price: Number(product.price),
  };
}

router.get('/', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const sortKey = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

  const where = {};
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { author: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (categoryParam && categoryParam.toLowerCase() !== 'all') {
    const asNumber = Number(categoryParam);
    if (Number.isInteger(asNumber) && asNumber > 0) {
      where.categoryId = asNumber;
    } else {
      where.category = {
        OR: [
          { slug: { equals: categoryParam, mode: 'insensitive' } },
          { name: { equals: categoryParam, mode: 'insensitive' } },
        ],
      };
    }
  }

  const orderBy = SORT_OPTIONS[sortKey] || SORT_OPTIONS.newest;

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
  ]);

  return sendSuccess(
    res,
    { products: products.map(formatProduct) },
    'Products fetched',
    200,
    buildPaginationMeta(page, limit, total)
  );
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: {
      category: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  if (!product) {
    throw new AppError('Product not found', 404, 'NOT_FOUND');
  }

  return sendSuccess(res, { product: formatProduct(product) }, 'Product fetched');
});

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  validate({ body: productBodySchema }),
  async (req, res) => {
    const { categoryId, title, author, description, price, stock, isbn, coverColor, imageUrl } = req.body;

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new AppError('Referenced category does not exist', 400, 'INVALID_CATEGORY');
    }

    const baseSlug = slugify(`${title}-${author}`);
    const existingSlug = await prisma.product.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const product = await prisma.product.create({
      data: {
        title,
        slug,
        author,
        description,
        price,
        stock,
        categoryId,
        isbn: isbn || null,
        coverColor: coverColor || '#2d3a4a',
        imageUrl: imageUrl || null,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return sendSuccess(res, { product: formatProduct(product) }, 'Product created', 201);
  }
);

router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate({
    params: idParamSchema,
    body: productBodySchema.partial().refine((d) => Object.keys(d).length > 0, 'Provide at least one field to update'),
  }),
  async (req, res) => {
    if (req.body.categoryId !== undefined) {
      const category = await prisma.category.findUnique({ where: { id: req.body.categoryId } });
      if (!category) {
        throw new AppError('Referenced category does not exist', 400, 'INVALID_CATEGORY');
      }
    }

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: req.body,
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return sendSuccess(res, { product: formatProduct(product) }, 'Product updated');
  }
);

router.patch(
  '/:id/stock',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: idParamSchema, body: stockBodySchema }),
  async (req, res) => {
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { stock: req.body.stock },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return sendSuccess(res, { product: formatProduct(product) }, 'Stock updated');
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: idParamSchema }),
  async (req, res) => {
    const orderItemCount = await prisma.orderItem.count({
      where: { productId: req.params.id },
    });
    if (orderItemCount > 0) {
      throw new AppError(
        'Cannot delete a book that appears in existing orders; set stock to 0 instead',
        409,
        'PRODUCT_IN_ORDERS'
      );
    }

    await prisma.product.delete({ where: { id: req.params.id } });
    return sendSuccess(res, null, 'Product deleted');
  }
);

module.exports = router;
