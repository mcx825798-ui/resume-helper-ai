const mongoose = require('mongoose');
const BadRequestException = require('../exceptions/badRequest.exception');
const NotFoundException = require('../exceptions/notFound.exception');
const Job = require('../jobs/job.model');
const logger = require('../utils/logger');
const { escapeRegex } = require('../utils/regex');
const Application = require('./application.model');

// Applications are private: every query is scoped to the signed-in user, and
// someone else's application is reported as "not found".
const findOwnApplication = async (req) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new BadRequestException('Invalid application id');
  }
  const application = await Application.findOne({
    _id: id,
    user: req.user.id,
  });
  if (!application) {
    throw new NotFoundException('Application not found');
  }
  return application;
};

const createApplication = async (req, res) => {
  const { jobId, ...fields } = req.body;
  const data = { ...fields, user: req.user.id };

  if (jobId) {
    if (!mongoose.isValidObjectId(jobId)) {
      throw new BadRequestException('Invalid job id');
    }
    const job = await Job.findOne({ _id: jobId, user: req.user.id });
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    data.job = job._id;
  }

  const application = await Application.create(data);
  logger.info('Application created', {
    applicationId: application._id,
    userId: req.user.id,
  });
  res.status(201).json({ success: true, data: application });
};

// validateQuery stores the parsed query on req.body.
const listApplications = async (req, res) => {
  const { page, limit, keyword, status } = req.body;

  const filter = { user: req.user.id };
  if (status) {
    filter.status = status;
  }
  if (keyword) {
    const pattern = new RegExp(escapeRegex(keyword), 'i');
    filter.$or = [{ company: pattern }, { position: pattern }];
  }

  const [applications, totalItems] = await Promise.all([
    Application.find(filter)
      .sort({ appliedAt: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({ success: true, data: { applications, totalItems, page, limit } });
};

const getApplication = async (req, res) => {
  const application = await findOwnApplication(req);
  res.json({ success: true, data: application });
};

const updateApplication = async (req, res) => {
  const application = await findOwnApplication(req);
  application.set(req.body);
  await application.save();
  res.json({ success: true, data: application });
};

const deleteApplication = async (req, res) => {
  const application = await findOwnApplication(req);
  await application.deleteOne();

  logger.info('Application deleted', {
    applicationId: application._id,
    userId: req.user.id,
  });
  res.json({ success: true, message: 'Application deleted' });
};

module.exports = {
  createApplication,
  listApplications,
  getApplication,
  updateApplication,
  deleteApplication,
};
