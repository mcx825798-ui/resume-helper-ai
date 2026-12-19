const { createHash } = require('crypto');
const { zodTextFormat } = require('openai/helpers/zod');
const AppException = require('../exceptions/app.exception');
const config = require('../utils/config');
const { getClient } = require('./client');
const { buildInput, SYSTEM_PROMPT } = require('./analysis.prompt');
const { ResumeAnalysis } = require('./analysis.schema');
const { verifyAnalysis } = require('./analysis.verify');
const { retrieveGuidelines } = require('./guide/retrieve');

// Send OpenAI a stable id for abuse detection without exposing the user id.
const hashUserId = (userId) =>
  createHash('sha256').update(String(userId)).digest('hex').slice(0, 32);

const hasRefusal = (response) =>
  (response.output || []).some(
    (item) =>
      item.type === 'message' &&
      (item.content || []).some((part) => part.type === 'refusal'),
  );

// Ask the model and return { parsed, refused, model, usage }.
const askModel = async ({ input, userId }) => {
  const response = await getClient().responses.parse({
    model: config.OPENAI_MODEL,
    instructions: SYSTEM_PROMPT,
    input,
    text: { format: zodTextFormat(ResumeAnalysis, 'resume_analysis') },
    safety_identifier: hashUserId(userId),
    // Do not keep the resume text in the provider's stored responses.
    store: false,
  });
  return {
    parsed: response.output_parsed,
    refused: hasRefusal(response),
    model: response.model,
    usage: {
      inputTokens: response.usage?.input_tokens ?? 0,
      outputTokens: response.usage?.output_tokens ?? 0,
    },
  };
};

// Compare a resume with a job. Returns the checked analysis and token usage.
const analyzeResume = async ({ resumeText, job, userId }) => {
  // Advice from the resume guide that fits this job. Empty if unavailable.
  const guidelines = await retrieveGuidelines({ job, resumeText });

  const { parsed, refused, model, usage } = await askModel({
    input: buildInput({ resumeText, job, guidelines }),
    userId,
  });

  if (refused) {
    throw new AppException(422, 'The AI declined to analyse this content');
  }
  if (!parsed) {
    throw new AppException(502, 'The AI returned an unusable answer');
  }

  return {
    result: verifyAnalysis(parsed, resumeText, guidelines),
    model: model || config.OPENAI_MODEL,
    usage,
  };
};

module.exports = { analyzeResume };
