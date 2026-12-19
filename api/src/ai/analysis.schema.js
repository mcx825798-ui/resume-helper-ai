const { z } = require('zod');

// What the model must return. Used as a strict JSON schema, so every field is
// required; "nothing to say" is an empty array.
const ResumeAnalysis = z.object({
  matchScore: z
    .number()
    .int()
    .min(0)
    .max(100)
    .describe('How well the resume fits this job, 0 to 100'),
  summary: z
    .string()
    .describe('Two or three sentences: the overall fit and the single most important change'),
  matchedKeywords: z
    .array(z.string())
    .max(20)
    .describe('Skills or requirements from the job that the resume clearly shows'),
  missingKeywords: z
    .array(z.string())
    .max(20)
    .describe('Skills or requirements the job asks for that the resume does not show'),
  strengths: z.array(z.string()).max(6).describe('What already works well for this job'),
  gaps: z.array(z.string()).max(6).describe('The biggest weaknesses for this job'),
  rewrites: z
    .array(
      z.object({
        section: z.string().describe('Where it appears, e.g. "Experience - Acme" or "Summary"'),
        original: z
          .string()
          .describe('The exact text copied from the resume, character for character'),
        rewritten: z
          .string()
          .describe('A stronger version that keeps every fact and adds no new ones'),
        reason: z.string().describe('One sentence on why the new version is better for this job'),
        guidelineId: z
          .string()
          .describe(
            'The id of the guideline in <guidelines> that most shaped this rewrite, or an empty string if none did',
          ),
      }),
    )
    .max(8),
  suggestedAdditions: z
    .array(z.string())
    .max(6)
    .describe(
      'Things the candidate could add IF they are true, each phrased as a question',
    ),
});

module.exports = { ResumeAnalysis };
