import { z } from "zod";
import { normalizeBdPhone } from "@/lib/utils/phone";
import { bloodGroupSchema, cleanText, districtSchema } from "./common";

// Messages are feedback keys (see lib/i18n/messages/feedback.ts), translated on screen.
const optionalBdPhone = z
  .string({ error: "This field is required" })
  .trim()
  .refine((v) => v === "" || normalizeBdPhone(v) !== null, "phoneInvalid")
  .transform((v) => (v === "" ? "" : normalizeBdPhone(v)!));

const donorFields = z.object({
  fullName: z
    .string({ error: "fullNameRequired" })
    .transform(cleanText)
    .pipe(z.string().min(2, "fullNameRequired").max(80, "fullNameTooLong")),
  bloodGroup: bloodGroupSchema,
  district: districtSchema,
  area: z
    .string({ error: "This field is required" })
    .transform(cleanText)
    .pipe(z.string().max(80, "areaTooLong")),
  /** The number the donor uses on Telegram. */
  phone: optionalBdPhone,
  /** Consent to be added to the Telegram group after an admin has checked the details. */
  joinTelegram: z.boolean().default(false),
  /** Number of someone already in the group who can vouch for the donor. */
  reference: optionalBdPhone.default(""),
  available: z.boolean({ error: "This field is required" }),
  emailNotifications: z.boolean({ error: "This field is required" }),
});

export const donorProfileSchema = donorFields.superRefine((value, context) => {
  if (value.joinTelegram && value.phone === "") {
    context.addIssue({ code: "custom", path: ["phone"], message: "telegramPhoneRequired" });
  }
  if (value.reference !== "" && value.reference === value.phone) {
    context.addIssue({ code: "custom", path: ["reference"], message: "referenceSelf" });
  }
});

export type DonorProfileInput = z.input<typeof donorProfileSchema>;
export type DonorProfileValues = z.output<typeof donorProfileSchema>;

export const preferencesSchema = donorFields.pick({
  available: true,
  emailNotifications: true,
});

export type PreferencesValues = z.output<typeof preferencesSchema>;
