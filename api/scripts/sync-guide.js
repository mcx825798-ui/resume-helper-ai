// Usage: npm run kb:sync
// Reads the markdown files in src/ai/knowledge, embeds anything new or
// changed with OpenAI, and stores the result in MongoDB.
const mongoose = require('mongoose');
const { isAiConfigured } = require('../src/ai/client');
const config = require('../src/utils/config');
const { syncGuide } = require('../src/ai/guide/sync');

const main = async () => {
  if (!isAiConfigured()) {
    throw new Error('OPENAI_API_KEY is required to embed the guide');
  }
  await mongoose.connect(config.MONGODB_URI);
  const summary = await syncGuide();
  console.log(
    `Guide synced: ${summary.total} chunks (${summary.embedded} embedded, ` +
      `${summary.unchanged} unchanged, ${summary.removed} removed).`,
  );
};

main()
  .catch((error) => {
    console.error(`Guide sync failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
