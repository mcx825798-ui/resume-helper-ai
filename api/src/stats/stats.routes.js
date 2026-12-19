const { Router } = require('express');
const authGuard = require('../middleware/authGuard.middleware');
const statsController = require('./stats.controller');

const statsRouter = Router();

statsRouter.use(authGuard);
statsRouter.get('/', statsController.getStats);

module.exports = statsRouter;
