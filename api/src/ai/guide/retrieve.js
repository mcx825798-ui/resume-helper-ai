const config = require('../../utils/config');
const logger = require('../../utils/logger');
const { embedTexts } = require('./embeddings');
const GuideChunk = require('./guide.model');

// How many pieces of advice to give the model, and the lowest similarity worth
// using. The whole guide is resume advice, so some of it applies to every job:
// the floor only guards against empty or meaningless matches, and TOP_K does the
// real selecting. Not tuned against real embeddings yet - check it once a real
// key is available.
const TOP_K = 5;
const MIN_SCORE = 0.05;
const QUERY_MAX_CHARS = 2500;
// The chunks change only when the guide is synced, so keep them in memory.
const CACHE_MS = 10 * 60 * 1000;

let cache = null;

const clearIndexCache = () => {
  cache = null;
};

const loadIndex = async () => {
  if (cache && Date.now() - cache.loadedAt < CACHE_MS) {
    return cache.chunks;
  }
  const chunks = await GuideChunk.find({ embeddingModel: config.OPENAI_EMBEDDING_MODEL })
    .select('chunkId source title content embedding')
    .lean();
  cache = { chunks, loadedAt: Date.now() };
  return chunks;
};

const cosine = (a, b) => {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA && normB ? dot / Math.sqrt(normA * normB) : 0;
};

// What to look for: the job, plus the top of the resume, which hints at the
// candidate's level (student, career changer, senior) and field.
const buildQuery = ({ job, resumeText }) =>
  [
    `Job: ${job.title} at ${job.company}`,
    job.description || '',
    `Candidate: ${(resumeText || '').slice(0, 600)}`,
  ]
    .join('\n')
    .slice(0, QUERY_MAX_CHARS);

// Find the guide chunks most relevant to this job and resume. Returns [] (and
// never throws) if there is no guide or the lookup fails: the analysis is
// still useful without the extra advice.
const retrieveGuidelines = async ({ job, resumeText }) => {
  try {
    const chunks = await loadIndex();
    if (chunks.length === 0) {
      logger.warn('No resume guide in the database. Run "npm run kb:sync".');
      return [];
    }

    const [queryVector] = await embedTexts([buildQuery({ job, resumeText })]);

    return chunks
      .map((chunk) => ({
        id: chunk.chunkId,
        title: chunk.title,
        content: chunk.content,
        score: cosine(queryVector, chunk.embedding),
      }))
      .filter((chunk) => chunk.score >= MIN_SCORE)
      .sort((a, b) => b.score - a.score)
      .slice(0, TOP_K);
  } catch (error) {
    logger.warn('Guide lookup failed, continuing without it', { error: error.message });
    return [];
  }
};

module.exports = {
  retrieveGuidelines,
  clearIndexCache,
  cosine,
  buildQuery,
  TOP_K,
  MIN_SCORE,
};
