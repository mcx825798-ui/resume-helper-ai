const { z } = require('zod');

const createAnalysisSchema = z.object({
  resumeId: z.string().min(1, 'resumeId is required'),
  jobId: z.string().min(1, 'jobId is required'),
});

// GET /analyses query string
const listAnalysesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = { createAnalysisSchema, listAnalysesQuerySchema };
