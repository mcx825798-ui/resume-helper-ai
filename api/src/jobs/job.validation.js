const { z } = require('zod');

const jobFields = {
  title: z.string().trim().min(1, 'Title is required').max(200),
  company: z.string().trim().min(1, 'Company is required').max(200),
  location: z.string().trim().max(200).optional(),
  // An empty string clears the field.
  url: z.union([z.url('Invalid URL').max(2000), z.literal('')]).optional(),
  description: z.string().trim().max(5000).optional(),
};

const createJobSchema = z.object(jobFields);

// PATCH: every field is optional, but the ones sent must still be valid.
const updateJobSchema = z.object(jobFields).partial();

// GET /jobs query string
const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().optional(),
});

module.exports = { createJobSchema, updateJobSchema, listJobsQuerySchema };
