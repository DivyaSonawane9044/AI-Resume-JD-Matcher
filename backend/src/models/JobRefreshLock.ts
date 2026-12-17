import { Schema, model } from "mongoose";

/**
 * A lease so that only one API instance refreshes jobs at a time.
 * Holding it = the document's owner is you and lockedUntil is in the future.
 */
const jobRefreshLockSchema = new Schema({
  _id: { type: String, required: true },
  owner: { type: String, required: true },
  lockedUntil: { type: Date, required: true },
  acquiredAt: { type: Date, required: true },
});

export const JobRefreshLockModel = model("JobRefreshLock", jobRefreshLockSchema);
