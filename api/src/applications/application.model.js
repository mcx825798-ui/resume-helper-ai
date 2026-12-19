const mongoose = require('mongoose');

const APPLICATION_STATUSES = [
  'applied',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
];

// One job application the user is tracking. Belongs to exactly one user.
const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Optional link to a saved job.
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    company: { type: String, required: true, trim: true },
    position: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'applied',
    },
    appliedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true },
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

const Application = mongoose.model('Application', applicationSchema);
Application.STATUSES = APPLICATION_STATUSES;

module.exports = Application;
