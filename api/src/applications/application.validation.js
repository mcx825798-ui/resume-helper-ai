const { z } = require('zod');

const STATUSES = ['applied', 'interviewing', 'offer', 'rejected', 'withdrawn'];

const applicationFields = {
  company: z.string().trim().min(1, 'Company is required').max(200),
  position: z.string().trim().min(1, 'Position is required').max(200),
  status: z.enum(STATUSES),
  appliedAt: z.coerce.date(),
  notes: z.string().trim().max(5000),
};

const createApplicationSchema = z.object({
  ...applicationFields,
  status: applicationFields.status.optional(),
  appliedAt: applicationFields.appliedAt.optional(),
  notes: applicationFields.notes.optional(),
  // Link to one of the user's saved jobs.
  jobId: z.string().min(1).optional(),
});

// PATCH: every field is optional, but the ones sent must still be valid.
const updateApplicationSchema = z.object(applicationFields).partial();

// GET /applications query string
const listApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().optional(),
  status: z.enum(STATUSES).optional(),
});

module.exports = {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
};
