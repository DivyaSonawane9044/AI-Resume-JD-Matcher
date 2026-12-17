declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth after the JWT cookie is verified. */
      userId?: string;
    }
  }
}

export {};
