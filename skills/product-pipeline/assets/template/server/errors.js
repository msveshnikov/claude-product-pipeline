/** An error the client may see. Clients translate "code"; "message" is for logs and developers. */
export class AppError extends Error {
    constructor(status, code, message = code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

/** Wraps an async handler, so that no route needs its own try/catch. */
export const route = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

export const errorHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.name === 'CastError') error = new AppError(404, 'NOT_FOUND');
    if (error.name === 'ValidationError') error = new AppError(400, 'BAD_INPUT', error.message);
    if (error.type === 'entity.too.large') error = new AppError(413, 'TOO_LARGE');
    if (error.type === 'entity.parse.failed') error = new AppError(400, 'BAD_INPUT', 'Broken JSON');
    const status = error.status || 500;
    if (status >= 500) console.error(`${req.method} ${req.path} error:`, error);
    // Details of our own failures stay in the logs.
    res.status(status).json({ error: error instanceof AppError ? error.message : 'Something went wrong', code: error.code && error instanceof AppError ? error.code : 'FAILED' });
};
