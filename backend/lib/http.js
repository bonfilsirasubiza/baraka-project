class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(new AppError(400, result.error.issues.map((issue) => issue.message).join('; ')));
  }
  req.body = result.data;
  next();
};

const notFound = (req, res, next) => next(new AppError(404, 'Endpoint not found.'));

const errorHandler = (error, req, res, next) => {
  let status = error.status || 500;
  let message = error.message || 'Server error.';

  if (error.code === '23505') {
    status = 409;
    message = 'That record already exists.';
  }
  if (error.code === '23503') {
    status = 400;
    message = 'A related record was not found.';
  }
  if (error.code === '22P02') {
    status = 400;
    message = 'Invalid identifier.';
  }

  if (status >= 500) console.error(error);
  res.status(status).json({ error: message });
};

module.exports = { AppError, asyncHandler, validate, notFound, errorHandler };
