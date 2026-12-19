// Usage: npm run kb:eval
// Checks that searching the resume guide finds sensible advice. Each case is a
// job and the start of a resume, plus the guide file(s) that should show up in
// the top results. Run it with a real OPENAI_API_KEY after "npm run kb:sync",
// and again whenever you edit the guide or change the embedding model.
const mongoose = require('mongoose');
const { isAiConfigured } = require('../src/ai/client');
const config = require('../src/utils/config');
const { retrieveGuidelines } = require('../src/ai/guide/retrieve');

const CASES = [
  {
    name: 'Senior frontend engineer',
    job: { title: 'Senior Frontend Engineer', company: 'Acme', description: 'Build React and TypeScript web applications. Lead a design system, improve performance and mentor developers.' },
    resumeText: 'Senior Frontend Engineer with seven years of experience building React applications.',
    expect: ['software-engineering-resumes'],
  },
  {
    name: 'Data engineer',
    job: { title: 'Data Engineer', company: 'Globex', description: 'Design data pipelines in Python and SQL on a cloud platform. Own reliability and cost of the warehouse.' },
    resumeText: 'Data engineer with four years of experience in Python, SQL and Airflow.',
    expect: ['software-engineering-resumes'],
  },
  {
    name: 'Marketing manager',
    job: { title: 'Marketing Manager', company: 'Initech', description: 'Own campaigns, the marketing budget and the lead pipeline. Report results to leadership.' },
    resumeText: 'Marketing specialist with five years of experience in email and paid campaigns.',
    expect: ['business-and-non-technical-roles'],
  },
  {
    name: 'Sales representative',
    job: { title: 'Sales Representative', company: 'Umbrella', description: 'Grow revenue in your territory, manage accounts and hit quarterly targets using the CRM.' },
    resumeText: 'Account executive with three years of experience in B2B software sales.',
    expect: ['business-and-non-technical-roles'],
  },
  {
    name: 'Recent graduate',
    job: { title: 'Junior Analyst', company: 'Hooli', description: 'Entry level role analysing data and preparing reports for the finance team.' },
    resumeText: 'Recent graduate. Bachelor of Commerce. Final year capstone project and a part-time retail job.',
    expect: ['early-career-and-career-change'],
  },
  {
    name: 'Career changer',
    job: { title: 'UX Designer', company: 'Pied Piper', description: 'Design user flows and prototypes. No formal design degree required; portfolio expected.' },
    resumeText: 'Former secondary school teacher moving into design after completing a UX course.',
    expect: ['early-career-and-career-change'],
  },
];

const main = async () => {
  if (!isAiConfigured()) {
    throw new Error('OPENAI_API_KEY is required to embed the search queries');
  }
  await mongoose.connect(config.MONGODB_URI);

  let hits = 0;
  for (const testCase of CASES) {
    const results = await retrieveGuidelines({ job: testCase.job, resumeText: testCase.resumeText });
    const sources = results.map((r) => r.id.split('#')[0]);
    const hit = testCase.expect.some((source) => sources.includes(source));
    hits += hit ? 1 : 0;

    console.log(`${hit ? 'PASS' : 'MISS'}  ${testCase.name}`);
    console.log(`      wanted: ${testCase.expect.join(', ')}`);
    results.forEach((r) => console.log(`      ${r.score.toFixed(2)}  ${r.id}`));
  }

  console.log(`\n${hits} of ${CASES.length} cases found the advice they should.`);
  if (hits < CASES.length) {
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error(`Guide eval failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
