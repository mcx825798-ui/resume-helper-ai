const config = require('../../utils/config');
const { getClient } = require('../client');

// The API accepts many inputs per call; stay well below its limits.
const BATCH_SIZE = 64;

// Turn texts into vectors, in the same order. Throws if the API fails.
const embedTexts = async (texts) => {
  const vectors = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const response = await getClient().embeddings.create({
      model: config.OPENAI_EMBEDDING_MODEL,
      input: texts.slice(start, start + BATCH_SIZE),
    });
    // Results carry their input position; sort to be safe.
    const sorted = [...response.data].sort((a, b) => a.index - b.index);
    vectors.push(...sorted.map((item) => item.embedding));
  }
  return vectors;
};

module.exports = { embedTexts };
