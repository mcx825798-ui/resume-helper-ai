const mongoose = require('mongoose');
const Analysis = require('../analyses/analysis.model');
const Application = require('../applications/application.model');
const Job = require('../jobs/job.model');
const Resume = require('../resumes/resume.model');

// Numbers for the dashboard, for the signed-in user only.
const getStats = async (req, res) => {
  const user = new mongoose.Types.ObjectId(req.user.id);

  const [jobs, resumes, byStatus, scores, analyses] = await Promise.all([
    Job.countDocuments({ user }),
    Resume.countDocuments({ user }),
    Application.aggregate([
      { $match: { user } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Analysis.aggregate([
      { $match: { user, status: 'completed', matchScore: { $ne: null } } },
      { $group: { _id: null, average: { $avg: '$matchScore' } } },
    ]),
    Analysis.countDocuments({ user }),
  ]);

  // Every status is present, even when there are none, so clients can rely on it.
  const counts = Object.fromEntries(Application.STATUSES.map((s) => [s, 0]));
  for (const row of byStatus) {
    counts[row._id] = row.count;
  }

  res.json({
    success: true,
    data: {
      jobs,
      resumes,
      applications: {
        total: Object.values(counts).reduce((sum, n) => sum + n, 0),
        byStatus: counts,
      },
      analyses: {
        total: analyses,
        averageScore: scores.length ? Math.round(scores[0].average) : null,
      },
    },
  });
};

module.exports = { getStats };
