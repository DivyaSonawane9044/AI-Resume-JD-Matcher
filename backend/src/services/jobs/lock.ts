import { randomUUID } from "node:crypto";
import { JobRefreshLockModel } from "../../models/JobRefreshLock.js";

/**
 * A lease in MongoDB so that only one API instance refreshes at a time.
 * A crashed holder's lease simply runs out after `ttlMs`.
 */
const LOCK_ID = "jobs-refresh";
export const instanceId = `${process.pid}-${randomUUID().slice(0, 8)}`;

export async function acquireLock(owner = instanceId, ttlMs = 15 * 60_000, now = new Date()): Promise<boolean> {
  try {
    const doc = await JobRefreshLockModel.findOneAndUpdate(
      { _id: LOCK_ID, $or: [{ lockedUntil: { $lt: now } }, { owner }] },
      { $set: { owner, lockedUntil: new Date(now.getTime() + ttlMs), acquiredAt: now } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    return doc?.owner === owner;
  } catch (err) {
    // Upsert hit the unique _id: someone else holds a live lease.
    if ((err as { code?: number })?.code === 11000) return false;
    throw err;
  }
}

/** Extends the lease while a long refresh is still working. */
export async function renewLock(owner = instanceId, ttlMs = 15 * 60_000): Promise<boolean> {
  const res = await JobRefreshLockModel.updateOne({ _id: LOCK_ID, owner }, { $set: { lockedUntil: new Date(Date.now() + ttlMs) } });
  return res.matchedCount === 1;
}

export async function releaseLock(owner = instanceId): Promise<void> {
  await JobRefreshLockModel.deleteOne({ _id: LOCK_ID, owner });
}
