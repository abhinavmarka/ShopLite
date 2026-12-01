const { AppError } = require('../utils/apiError');

function formatZodIssues(issues = []) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

function validate(schemas) {
  return (req, res, next) => {
    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);
      if (!parsed.success) {
        return next(
          new AppError(
            'Validation failed',
            400,
            'VALIDATION_ERROR',
            formatZodIssues(parsed.error.issues)
          )
        );
      }

      if (target === 'query') {
        req.validatedQuery = parsed.data;
      } else {
        req[target] = parsed.data;
      }
    }

    return next();
  };
}

module.exports = { validate };
