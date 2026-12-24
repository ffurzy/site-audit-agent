import { z } from "zod";

const weaknessSchema = z.object({
  title: z.string().describe("The problem in a few words"),
  explanation: z
    .string()
    .describe("Why this costs the business customers, 1-2 sentences"),
  url: z
    .string()
    .describe("The page where you saw it, exactly as fetch_page returned it"),
  quote: z
    .string()
    .describe("Exact text copied from that page, without changes"),
  kind: z
    .enum(["stated", "missing"])
    .describe(
      "stated = the quote itself shows the problem, missing = something was not found on the pages you opened",
    ),
});

export const emailSchema = z.object({
  subject: z.string(),
  body: z.string().describe("Email to the owner, written by the email rules"),
});

export const reportSchema = z.object({
  weaknesses: z.array(weaknessSchema).max(3),
  email: emailSchema
    .nullable()
    .describe(
      "null if the website could not be read or no weakness is of kind stated",
    ),
  problem: z
    .string()
    .nullable()
    .describe("What went wrong, or null if all is well"),
});

export type Weakness = z.infer<typeof weaknessSchema>;
export type Email = z.infer<typeof emailSchema>;
export type Report = z.infer<typeof reportSchema>;

export const reportJsonSchema = z.toJSONSchema(reportSchema, {
  target: "draft-7",
});
