const mongoose = require('mongoose');

const ANALYSIS_STATUSES = ['pending', 'completed', 'failed'];

// One AI comparison of a resume with a job. Belongs to exactly one user.
const analysisSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resume: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
      index: true,
    },
    // The job can be deleted later, so keep what we need to show.
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    resumeName: { type: String, required: true },
    jobTitle: { type: String, required: true },
    jobCompany: { type: String, required: true },
    status: { type: String, enum: ANALYSIS_STATUSES, default: 'pending' },
    // Copied out of result so lists do not need to load the whole result.
    matchScore: { type: Number },
    result: { type: mongoose.Schema.Types.Mixed },
    error: { type: String },
    model: { type: String },
    usage: {
      inputTokens: { type: Number },
      outputTokens: { type: Number },
    },
    completedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_, ret) {
        delete ret.__v;
      },
    },
  },
);

const Analysis = mongoose.model('Analysis', analysisSchema);
Analysis.STATUSES = ANALYSIS_STATUSES;

module.exports = Analysis;
