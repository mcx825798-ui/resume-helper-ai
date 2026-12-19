const { Router } = require('express');
const authRouter = require('./auth/auth.routes');
const userRouter = require('./users/user.routes');
const uploadRouter = require('./upload/upload.routes');
const resumeRouter = require('./resumes/resume.routes');
const jobRouter = require('./jobs/job.routes');
const applicationRouter = require('./applications/application.routes');
const analysisRouter = require('./analyses/analysis.routes');
const statsRouter = require('./stats/stats.routes');

const v1Router = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/users', userRouter);
v1Router.use('/upload', uploadRouter);
v1Router.use('/resumes', resumeRouter);
v1Router.use('/jobs', jobRouter);
v1Router.use('/applications', applicationRouter);
v1Router.use('/analyses', analysisRouter);
v1Router.use('/stats', statsRouter);

module.exports = v1Router;
