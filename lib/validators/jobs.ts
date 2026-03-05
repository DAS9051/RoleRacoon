import { z } from "zod";

export const JobCategorySchema = z.enum(["swe", "data", "research"]);
export const JobStatusSchema = z.enum(["active", "likely_closed", "closed"]);
export const EmploymentTypeSchema = z.enum(["remote", "hybrid", "on-site"]);
export const PostedWindowSchema = z.enum(["24h", "7d", "14d", "30d"]);

export const JobsQuerySchema = z.object({
  category: JobCategorySchema.optional(),
  keywords: z.string().max(200).optional(),
  location: z.string().max(100).optional(),
  employmentType: EmploymentTypeSchema.optional(),
  postedWindow: PostedWindowSchema.optional(),
  includelikelyclosed: z
    .string()
    .transform((v) => v === "true" || v === "1")
    .optional(),
  includeclosed: z
    .string()
    .transform((v) => v === "true" || v === "1")
    .optional(),
  page: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().min(1).max(1000))
    .optional()
    .default("1"),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().min(1).max(100))
    .optional()
    .default("20"),
});

export type JobsQuery = z.infer<typeof JobsQuerySchema>;

export function postedWindowToDate(window: string): Date | undefined {
  const map: Record<string, number> = {
    "24h": 1,
    "7d": 7,
    "14d": 14,
    "30d": 30,
  };
  const days = map[window];
  if (!days) return undefined;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}
