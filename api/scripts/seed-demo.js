// Usage: npm run seed -- --yes
// Creates a demo account with a few jobs and applications, so a fresh clone has
// something to look at. Safe to run twice: it skips what already exists.
const mongoose = require('mongoose');
const Application = require('../src/applications/application.model');
const Job = require('../src/jobs/job.model');
const User = require('../src/users/user.model');
const config = require('../src/utils/config');
const { hashPassword } = require('../src/utils/password');

const DEMO_PASSWORD = 'Demo12345';
const ACCOUNTS = [
  { fullName: 'Alex Morgan', email: 'demo@resumehelper.test', accountType: 'user' },
  { fullName: 'Dana Admin', email: 'admin@resumehelper.test', accountType: 'admin' },
];

const JOBS = [
  {
    title: 'Senior Frontend Engineer',
    company: 'Northwind',
    location: 'Sydney (hybrid)',
    description:
      'Lead our React and TypeScript design system, improve web performance and mentor developers. GraphQL and a testing strategy are a plus.',
  },
  {
    title: 'Full-stack Developer',
    company: 'Lumen Labs',
    location: 'Remote',
    description: 'Build features end to end with Node.js, React and PostgreSQL. Own services in production.',
  },
  {
    title: 'Platform Engineer',
    company: 'Tidewater',
    location: 'Melbourne',
    description: 'Run our Kubernetes platform and improve CI/CD and reliability. Terraform and AWS required.',
  },
];

const APPLICATIONS = [
  { company: 'Northwind', position: 'Senior Frontend Engineer', status: 'interviewing', appliedAt: '2026-12-02', notes: 'Phone screen done. Take-home due Friday.' },
  { company: 'Lumen Labs', position: 'Full-stack Developer', status: 'applied', appliedAt: '2026-12-10' },
  { company: 'Harbour Pay', position: 'Frontend Developer', status: 'offer', appliedAt: '2026-11-20', notes: 'Verbal offer, waiting on the contract.' },
  { company: 'Tidewater', position: 'Platform Engineer', status: 'rejected', appliedAt: '2026-11-14' },
  { company: 'Kestrel', position: 'UI Engineer', status: 'withdrawn', appliedAt: '2026-11-08', notes: 'The role became on-site.' },
];

const main = async () => {
  if (!process.argv.includes('--yes')) {
    throw new Error('Pass --yes to confirm. This writes demo data to ' + config.MONGODB_URI.replace(/\/\/.*@/, '//***@'));
  }
  if (config.NODE_ENV === 'production' && !process.env.ALLOW_SEED_IN_PRODUCTION) {
    throw new Error('Refusing to seed demo data with NODE_ENV=production. Run with NODE_ENV=dev.');
  }

  await mongoose.connect(config.MONGODB_URI);
  const password = await hashPassword(DEMO_PASSWORD);

  let demoUser;
  for (const account of ACCOUNTS) {
    let user = await User.findOne({ email: account.email });
    if (!user) {
      user = await User.create({ ...account, password, passwordHistory: [password] });
      console.log(`Created ${account.accountType} ${account.email}`);
    }
    if (account.accountType === 'user') demoUser = user;
  }

  if ((await Job.countDocuments({ user: demoUser._id })) === 0) {
    await Job.insertMany(JOBS.map((job) => ({ ...job, user: demoUser._id })));
    console.log(`Added ${JOBS.length} jobs`);
  }
  if ((await Application.countDocuments({ user: demoUser._id })) === 0) {
    await Application.insertMany(APPLICATIONS.map((a) => ({ ...a, user: demoUser._id })));
    console.log(`Added ${APPLICATIONS.length} applications`);
  }

  console.log(`\nSign in as demo@resumehelper.test or admin@resumehelper.test with the password ${DEMO_PASSWORD}`);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
