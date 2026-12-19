const mongoose = require('mongoose');
const { analyzeResume } = require('../ai/analysis.service');
const { isAiConfigured } = require('../ai/client');
const { extractPdfText } = require('../ai/pdf');
const AppException = require('../exceptions/app.exception');
const BadRequestException = require('../exceptions/badRequest.exception');
const ConflictException = require('../exceptions/conflict.exception');
const NotFoundException = require('../exceptions/notFound.exception');
const ServiceUnavailableException = require('../exceptions/serviceUnavailable.exception');
const TooManyRequestsException = require('../exceptions/tooManyRequests.exception');
const Job = require('../jobs/job.model');
const Resume = require('../resumes/resume.model');
const config = require('../utils/config');
const logger = require('../utils/logger');
const { getObjectBuffer } = require('../utils/s3');
const Analysis = require('./analysis.model');

const DAY_MS = 24 * 60 * 60 * 1000;
// A pending analysis older than this has been lost (for example a restart).
const STALE_AFTER_MS = 5 * 60 * 1000;

// Analyses are private: every query is scoped to the signed-in user, and
// someone else's analysis is reported as "not found".
const findOwnAnalysis = async (req) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new BadRequestException('Invalid analysis id');
  }
  const analysis = await Analysis.findOne({ _id: id, user: req.user.id });
  if (!analysis) {
    throw new NotFoundException('Analysis not found');
  }
  return analysis;
};

// Message shown to the user. Our own errors are safe to show; anything else
// (network, SDK, bugs) is replaced so internals never leak.
const publicMessage = (error) =>
  error instanceof AppException && error.status < 500
    ? error.message
    : 'The analysis failed. Please try again.';

// Read the resume text, extracting it from the PDF the first time.
const getResumeText = async (resumeId) => {
  const resume = await Resume.findById(resumeId).select('+text');
  if (!resume) {
    throw new NotFoundException('Resume no longer exists');
  }
  if (resume.text) {
    return resume.text;
  }
  const buffer = await getObjectBuffer(resume.fileKey);
  resume.text = await extractPdfText(buffer);
  await resume.save();
  return resume.text;
};

// Runs after the request has been answered. Never throws.
const runAnalysis = async (analysisId, job) => {
  try {
    const analysis = await Analysis.findById(analysisId);
    if (!analysis) {
      return;
    }

    const resumeText = await getResumeText(analysis.resume);
    const { result, model, usage } = await analyzeResume({
      resumeText,
      job,
      userId: analysis.user,
    });

    analysis.status = 'completed';
    analysis.result = result;
    analysis.matchScore = result.matchScore;
    analysis.model = model;
    analysis.usage = usage;
    analysis.completedAt = new Date();
    await analysis.save();
    // Log ids and sizes only - never the resume or the result.
    logger.info('Analysis completed', { analysisId, ...usage });
  } catch (error) {
    logger.error('Analysis failed', { analysisId, error: error.message });
    await Analysis.findByIdAndUpdate(analysisId, {
      status: 'failed',
      error: publicMessage(error),
      completedAt: new Date(),
    }).catch(() => {});
  }
};

const createAnalysis = async (req, res) => {
  const { resumeId, jobId } = req.body;
  const userId = req.user.id;

  if (!isAiConfigured()) {
    throw new ServiceUnavailableException(
      'AI analysis is not configured on this server',
    );
  }
  if (!mongoose.isValidObjectId(resumeId) || !mongoose.isValidObjectId(jobId)) {
    throw new BadRequestException('Invalid resume or job id');
  }

  const [resume, job] = await Promise.all([
    Resume.findOne({ _id: resumeId, user: userId }),
    Job.findOne({ _id: jobId, user: userId }),
  ]);
  if (!resume) {
    throw new NotFoundException('Resume not found');
  }
  if (!job) {
    throw new NotFoundException('Job not found');
  }

  const running = await Analysis.exists({
    user: userId,
    status: 'pending',
    createdAt: { $gt: new Date(Date.now() - STALE_AFTER_MS) },
  });
  if (running) {
    throw new ConflictException('An analysis is already running. Please wait for it to finish.');
  }

  const startedToday = await Analysis.countDocuments({
    user: userId,
    createdAt: { $gt: new Date(Date.now() - DAY_MS) },
  });
  if (startedToday >= config.AI_DAILY_LIMIT) {
    throw new TooManyRequestsException(
      `Daily limit of ${config.AI_DAILY_LIMIT} analyses reached. Try again tomorrow.`,
    );
  }

  const analysis = await Analysis.create({
    user: userId,
    resume: resume._id,
    job: job._id,
    resumeName: resume.fileName,
    jobTitle: job.title,
    jobCompany: job.company,
  });

  // Answer straight away; the client polls GET /analyses/:id.
  res.status(202).json({ success: true, data: analysis });

  runAnalysis(analysis._id, job.toObject());
};

// validateQuery stores the parsed query on req.body.
const listAnalyses = async (req, res) => {
  const { page, limit } = req.body;
  const filter = { user: req.user.id };

  const [analyses, totalItems] = await Promise.all([
    Analysis.find(filter)
      .select('-result')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Analysis.countDocuments(filter),
  ]);

  res.json({ success: true, data: { analyses, totalItems, page, limit } });
};

const getAnalysis = async (req, res) => {
  const analysis = await findOwnAnalysis(req);

  if (
    analysis.status === 'pending' &&
    Date.now() - analysis.createdAt.getTime() > STALE_AFTER_MS
  ) {
    analysis.status = 'failed';
    analysis.error = 'The analysis timed out. Please try again.';
    analysis.completedAt = new Date();
    await analysis.save();
  }

  res.json({ success: true, data: analysis });
};

const deleteAnalysis = async (req, res) => {
  const analysis = await findOwnAnalysis(req);
  await analysis.deleteOne();
  res.json({ success: true, message: 'Analysis deleted' });
};

module.exports = {
  createAnalysis,
  listAnalyses,
  getAnalysis,
  deleteAnalysis,
};
