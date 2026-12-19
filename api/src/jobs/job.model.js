const mongoose = require('mongoose');

// A job the user found and saved. Every job belongs to exactly one user.
const jobSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    url: { type: String, trim: true },
    description: { type: String, trim: true },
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

module.exports = mongoose.model('Job', jobSchema);
