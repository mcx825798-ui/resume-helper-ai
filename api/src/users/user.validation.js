const { passwordSchema } = require('../auth/auth.validation');
const { z } = require('zod');

// PATCH
// ignore unknown
const updateMeSchema = z.object({
  fullName: z.string().trim().min(1).optional(),
  displayName: z.string().trim().optional(),
  role: z.enum(['Student', 'Other']).optional(),
  field: z.enum(['FE', 'BE']).optional(),
  goal: z.string().trim().optional(),
});

const updateMyPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

// GET /users (admin) query string
const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().optional(),
});

const updateAvatarSchema = z.object({
  fileKey: z.string().min(1),
});

module.exports = {
  listUsersQuerySchema,
  updateMeSchema,
  updateMyPasswordSchema,
  updateAvatarSchema,
};
