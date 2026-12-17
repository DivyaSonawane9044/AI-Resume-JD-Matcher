import { z } from "zod";

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE", 'Type "DELETE" to confirm.'),
  password: z.string().min(1, "Enter your password.").max(128),
});

export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
