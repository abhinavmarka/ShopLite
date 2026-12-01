const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/apiError');
const { sendSuccess } = require('../utils/apiResponse');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().min(7).max(20).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const addressBodySchema = z.object({
  label: z.string().trim().max(40).optional().nullable(),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().nullable(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(100),
  isDefault: z.boolean().optional(),
});

router.get('/', async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'Profile fetched');
});

router.patch('/', validate({ body: updateProfileSchema }), async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: req.body,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return sendSuccess(res, { user }, 'Profile updated');
});

router.patch('/password', validate({ body: changePasswordSchema }), async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash },
  });

  return sendSuccess(res, null, 'Password updated successfully');
});

router.get('/addresses', async (req, res) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });

  return sendSuccess(res, { addresses }, 'Addresses fetched');
});

router.post('/addresses', validate({ body: addressBodySchema }), async (req, res) => {
  const address = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.address.count({ where: { userId: req.user.id } });
    const shouldBeDefault = req.body.isDefault === true || existingCount === 0;

    if (shouldBeDefault) {
      await tx.address.updateMany({
        where: { userId: req.user.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.address.create({
      data: {
        ...req.body,
        label: req.body.label || null,
        line2: req.body.line2 || null,
        isDefault: shouldBeDefault,
        userId: req.user.id,
      },
    });
  });

  return sendSuccess(res, { address }, 'Address created', 201);
});

router.patch(
  '/addresses/:id',
  validate({
    params: idParamSchema,
    body: addressBodySchema.partial().refine((d) => Object.keys(d).length > 0, 'Provide at least one field to update'),
  }),
  async (req, res) => {
    const existing = await prisma.address.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== req.user.id) {
      throw new AppError('Address not found', 404, 'NOT_FOUND');
    }

    const address = await prisma.$transaction(async (tx) => {
      if (req.body.isDefault === true) {
        await tx.address.updateMany({
          where: { userId: req.user.id, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: existing.id },
        data: req.body,
      });
    });

    return sendSuccess(res, { address }, 'Address updated');
  }
);

router.patch('/addresses/:id/default', validate({ params: idParamSchema }), async (req, res) => {
  const existing = await prisma.address.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user.id) {
    throw new AppError('Address not found', 404, 'NOT_FOUND');
  }

  const address = await prisma.$transaction(async (tx) => {
    await tx.address.updateMany({
      where: { userId: req.user.id, isDefault: true },
      data: { isDefault: false },
    });

    return tx.address.update({
      where: { id: existing.id },
      data: { isDefault: true },
    });
  });

  return sendSuccess(res, { address }, 'Default address updated');
});

router.delete('/addresses/:id', validate({ params: idParamSchema }), async (req, res) => {
  const existing = await prisma.address.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user.id) {
    throw new AppError('Address not found', 404, 'NOT_FOUND');
  }

  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id: existing.id } });
    if (existing.isDefault) {
      const nextDefault = await tx.address.findFirst({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
      });
      if (nextDefault) {
        await tx.address.update({
          where: { id: nextDefault.id },
          data: { isDefault: true },
        });
      }
    }
  });

  return sendSuccess(res, null, 'Address deleted');
});

module.exports = router;
