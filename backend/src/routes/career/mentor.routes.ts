import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { book, getMentor, getMyProfile, listMentors, myBookings, updateBooking, upsertMyProfile } from "../../controllers/career/mentor.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { env } from "../../config/env.js";
import { bookSlotSchema, updateBookingSchema, upsertMentorProfileSchema } from "../../schemas/career/mentor.schema.js";

const HOUR = 60 * 60 * 1000;
const perUser = (limit: number, what: string) =>
  rateLimit({
    windowMs: HOUR,
    limit: env.isTest ? 1000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => `mentors:${req.userId}`,
    message: { error: { code: "RATE_LIMITED", message: `Too many ${what} in the last hour. Please try again later.` } },
  });

const bookingLimiter = perUser(10, "booking requests");
const profileLimiter = perUser(30, "profile updates");
const bookingUpdateLimiter = perUser(60, "booking updates");

/** Book a Mentor (opt-in peer mentors). Mounted at /api/mentors. "/me/…" routes come before "/:userId". */
export const mentorRouter = Router();

mentorRouter.use(requireAuth);
mentorRouter.get("/", listMentors);
mentorRouter.get("/me/profile", getMyProfile);
mentorRouter.put("/me/profile", profileLimiter, validateBody(upsertMentorProfileSchema), upsertMyProfile);
mentorRouter.get("/me/bookings", myBookings);
mentorRouter.patch("/bookings/:id", bookingUpdateLimiter, validateBody(updateBookingSchema), updateBooking);
mentorRouter.get("/:userId", getMentor);
mentorRouter.post("/:userId/book", bookingLimiter, validateBody(bookSlotSchema), book);
