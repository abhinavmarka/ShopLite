const express = require('express');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const { slugify } = require('../utils/slug');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const categoryBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300).optional().nullable(),
});

router.get('/', async (req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { products: true } },
    },
  });

  return sendSuccess(res, { categories }, 'Categories fetched');
});

router.get('/:id', validate({ params: idParamSchema }), async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { id: req.params.id },
    include: {
      _count: { select: { products: true } },
    },
  });

  if (!category) {
    throw new AppError('Category not found', 404, 'NOT_FOUND');
  }

  return sendSuccess(res, { category }, 'Category fetched');
});

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  validate({ body: categoryBodySchema }),
  async (req, res) => {
    const { name, description } = req.body;
    const slug = slugify(name);

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        description: description ?? null,
      },
    });

    return sendSuccess(res, { category }, 'Category created', 201);
  }
);

router.put(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: idParamSchema, body: categoryBodySchema.partial().refine((d) => Object.keys(d).length > 0, 'Provide at least one field to update') }),
  async (req, res) => {
    const data = { ...req.body };
    if (data.name) {
      data.slug = slugify(data.name);
    }

    const category = await prisma.category.update({
      where: { id: req.params.id },
      data,
    });

    return sendSuccess(res, { category }, 'Category updated');
  }
);

router.delete(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validate({ params: idParamSchema }),
  async (req, res) => {
    const productCount = await prisma.product.count({
      where: { categoryId: req.params.id },
    });

    if (productCount > 0) {
      throw new AppError(
        'Cannot delete category while books are assigned to it',
        409,
        'CATEGORY_IN_USE'
      );
    }

    await prisma.category.delete({ where: { id: req.params.id } });
    return sendSuccess(res, null, 'Category deleted');
  }
);

module.exports = router;
