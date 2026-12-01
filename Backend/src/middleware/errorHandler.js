const { Prisma } = require('@prisma/client');
const { env } = require('../config/env');
const { AppError } = require('../utils/apiError');

function notFoundHandler(req, res, next) {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'NOT_FOUND'));
}

function mapPrismaError(err) {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  if (err.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
    return new AppError(`A record with this ${target} already exists`, 409, 'CONFLICT');
  }
  if (err.code === 'P2025') {
    return new AppError('Requested record was not found', 404, 'NOT_FOUND');
  }
  if (err.code === 'P2003') {
    return new AppError('Referenced record does not exist or is in use', 400, 'BAD_REFERENCE');
  }
  return new AppError('Database request failed', 400, 'DATABASE_ERROR');
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const mapped = mapPrismaError(err) || err;
  const statusCode = mapped.statusCode || 500;
  const code = mapped.code || 'INTERNAL_ERROR';
  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : mapped.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  const payload = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (mapped.details !== undefined) {
    payload.error.details = mapped.details;
  }

  return res.status(statusCode).json(payload);
}

module.exports = { notFoundHandler, errorHandler };
