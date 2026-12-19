const mongoose = require('mongoose');
const BadRequestException = require('../exceptions/badRequest.exception');
const NotFoundException = require('../exceptions/notFound.exception');
const Application = require('../applications/application.model');
const logger = require('../utils/logger');
const { escapeRegex } = require('../utils/regex');
const Job = require('./job.model');

// Jobs are private: every query is scoped to the signed-in user, and someone
// else's job is reported as "not found" rather than "forbidden".
const findOwnJob = async (req) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new BadRequestException('Invalid job id');
  }
  const job = await Job.findOne({ _id: id, user: req.user.id });
  if (!job) {
    throw new NotFoundException('Job not found');
  }
  return job;
};

const createJob = async (req, res) => {
  const job = await Job.create({ ...req.body, user: req.user.id });
  logger.info('Job created', { jobId: job._id, userId: req.user.id });
  res.status(201).json({ success: true, data: job });
};

// validateQuery stores the parsed query on req.body.
const listJobs = async (req, res) => {
  const { page, limit, keyword } = req.body;

  const filter = { user: req.user.id };
  if (keyword) {
    const pattern = new RegExp(escapeRegex(keyword), 'i');
    filter.$or = [{ title: pattern }, { company: pattern }, { location: pattern }];
  }

  const [jobs, totalItems] = await Promise.all([
    Job.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Job.countDocuments(filter),
  ]);

  res.json({ success: true, data: { jobs, totalItems, page, limit } });
};

const getJob = async (req, res) => {
  const job = await findOwnJob(req);
  res.json({ success: true, data: job });
};

const updateJob = async (req, res) => {
  const job = await findOwnJob(req);
  job.set(req.body);
  await job.save();
  res.json({ success: true, data: job });
};

const deleteJob = async (req, res) => {
  const job = await findOwnJob(req);
  await job.deleteOne();
  // Keep the user's applications, just drop the link to the deleted job.
  await Application.updateMany({ job: job._id }, { $unset: { job: '' } });

  logger.info('Job deleted', { jobId: job._id, userId: req.user.id });
  res.json({ success: true, message: 'Job deleted' });
};

module.exports = { createJob, listJobs, getJob, updateJob, deleteJob };
