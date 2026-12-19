const { Router } = require('express');
const authGuard = require('../middleware/authGuard.middleware');
const {
  validate,
  validateQuery,
} = require('../middleware/validation.middleware');
const applicationController = require('./application.controller');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listApplicationsQuerySchema,
} = require('./application.validation');

const applicationRouter = Router();

applicationRouter.use(authGuard);

applicationRouter.post(
  '/',
  validate(createApplicationSchema),
  applicationController.createApplication,
);
applicationRouter.get(
  '/',
  validateQuery(listApplicationsQuerySchema),
  applicationController.listApplications,
);
applicationRouter.get('/:id', applicationController.getApplication);
applicationRouter.patch(
  '/:id',
  validate(updateApplicationSchema),
  applicationController.updateApplication,
);
applicationRouter.delete('/:id', applicationController.deleteApplication);

module.exports = applicationRouter;
