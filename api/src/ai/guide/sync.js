const { createHash } = require('crypto');
const config = require('../../utils/config');
const logger = require('../../utils/logger');
const { loadGuide } = require('./chunker');
const { embedTexts } = require('./embeddings');
const GuideChunk = require('./guide.model');
const { clearIndexCache } = require('./retrieve');

// What gets embedded for a chunk: the title helps the match, so include it.
const embeddedText = (chunk) => `${chunk.title}\n\n${chunk.content}`;

const hashOf = (chunk) =>
  createHash('sha256')
    .update(`${config.OPENAI_EMBEDDING_MODEL}\n${embeddedText(chunk)}`)
    .digest('hex');

// Make the database match the guide files. Only new or changed chunks are
// sent for embedding, and chunks that no longer exist are removed.
const syncGuide = async ({ dir } = {}) => {
  const chunks = loadGuide(dir);
  const existing = new Map(
    (await GuideChunk.find().select('chunkId hash')).map((c) => [c.chunkId, c.hash]),
  );

  const changed = chunks.filter((chunk) => existing.get(chunk.id) !== hashOf(chunk));
  const vectors = changed.length ? await embedTexts(changed.map(embeddedText)) : [];

  if (changed.length) {
    await GuideChunk.bulkWrite(
      changed.map((chunk, i) => ({
        updateOne: {
          filter: { chunkId: chunk.id },
          update: {
            $set: {
              chunkId: chunk.id,
              source: chunk.source,
              order: chunk.order,
              title: chunk.title,
              content: chunk.content,
              hash: hashOf(chunk),
              embeddingModel: config.OPENAI_EMBEDDING_MODEL,
              embedding: vectors[i],
            },
          },
          upsert: true,
        },
      })),
    );
  }

  const keep = chunks.map((chunk) => chunk.id);
  const removed = await GuideChunk.deleteMany({ chunkId: { $nin: keep } });

  clearIndexCache();
  const summary = {
    total: chunks.length,
    embedded: changed.length,
    unchanged: chunks.length - changed.length,
    removed: removed.deletedCount,
  };
  logger.info('Guide synced', summary);
  return summary;
};

module.exports = { syncGuide };
