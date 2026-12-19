const { Router } = require('express');
const authGuard = require('../middleware/authGuard.middleware');
const {
  validate,
  validateQuery,
} = require('../middleware/validation.middleware');
const jobController = require('./job.controller');
const {
  createJobSchema,
  updateJobSchema,
  listJobsQuerySchema,
} = require('./job.validation');

const jobRouter = Router();

jobRouter.use(authGuard);

jobRouter.post('/', validate(createJobSchema), jobController.createJob);
jobRouter.get('/', validateQuery(listJobsQuerySchema), jobController.listJobs);
jobRouter.get('/:id', jobController.getJob);
jobRouter.patch('/:id', validate(updateJobSchema), jobController.updateJob);
jobRouter.delete('/:id', jobController.deleteJob);

module.exports = jobRouter;
