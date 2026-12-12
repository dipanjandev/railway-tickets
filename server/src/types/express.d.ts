import type { AuthenticatedActor } from "../middleware/auth.middleware.ts";

declare global {
  namespace Express {
    interface Locals {
      actor?: AuthenticatedActor;
    }
  }
}
