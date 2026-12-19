const mongoose = require('mongoose');

// One searchable piece of the resume guide, with its embedding.
const guideChunkSchema = new mongoose.Schema(
  {
    chunkId: { type: String, required: true, unique: true },
    source: { type: String, required: true },
    order: { type: Number, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    // Hash of what was embedded (text and model). If it changes, re-embed.
    hash: { type: String, required: true },
    embeddingModel: { type: String, required: true },
    embedding: { type: [Number], required: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('GuideChunk', guideChunkSchema);
