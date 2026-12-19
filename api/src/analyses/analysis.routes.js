const { Router } = require('express');
const authGuard = require('../middleware/authGuard.middleware');
const {
  validate,
  validateQuery,
} = require('../middleware/validation.middleware');
const analysisController = require('./analysis.controller');
const {
  createAnalysisSchema,
  listAnalysesQuerySchema,
} = require('./analysis.validation');

const analysisRouter = Router();

analysisRouter.use(authGuard);

analysisRouter.post(
  '/',
  validate(createAnalysisSchema),
  analysisController.createAnalysis,
);
analysisRouter.get(
  '/',
  validateQuery(listAnalysesQuerySchema),
  analysisController.listAnalyses,
);
analysisRouter.get('/:id', analysisController.getAnalysis);
analysisRouter.delete('/:id', analysisController.deleteAnalysis);

module.exports = analysisRouter;
