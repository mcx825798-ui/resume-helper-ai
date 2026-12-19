const OpenAI = require('openai');
const ServiceUnavailableException = require('../exceptions/serviceUnavailable.exception');
const config = require('../utils/config');

let client;

const isAiConfigured = () => Boolean(config.OPENAI_API_KEY);

// Created on first use so the server starts fine without an API key.
const getClient = () => {
  if (!isAiConfigured()) {
    throw new ServiceUnavailableException(
      'AI analysis is not configured on this server',
    );
  }
  if (!client) {
    client = new OpenAI({
      apiKey: config.OPENAI_API_KEY,
      timeout: 90 * 1000,
      maxRetries: 2,
    });
  }
  return client;
};

module.exports = { getClient, isAiConfigured };
