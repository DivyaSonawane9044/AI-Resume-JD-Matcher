/**
 * An expected, user-facing error. Anything thrown that is NOT an AppError is
 * treated as a bug: logged in full and returned to the client as a generic 500.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = "ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, message, "BAD_REQUEST", details);
  }
  static unauthorized(message = "Please log in to continue.") {
    return new AppError(401, message, "UNAUTHORIZED");
  }
  static forbidden(message = "You do not have access to this resource.") {
    return new AppError(403, message, "FORBIDDEN");
  }
  static notFound(message = "Not found.") {
    return new AppError(404, message, "NOT_FOUND");
  }
  static conflict(message: string) {
    return new AppError(409, message, "CONFLICT");
  }
}
