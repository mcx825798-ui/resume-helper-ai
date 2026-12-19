require('dotenv').config();

const requiredConfigs = {
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  S3_BUCKET: process.env.S3_BUCKET,
  CLOUDFRONT_DOMAIN: process.env.CLOUDFRONT_DOMAIN,
};

const optionalConfigs = {
  PORT: process.env.PORT || 3000,
  // Anything but dev/test behaves like production: rate limiting on, no stack
  // traces in errors, no password-reset code in responses.
  NODE_ENV: process.env.NODE_ENV || 'production',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  AWS_REGION: process.env.AWS_REGION || 'ap-southeast-2',
  // Optional: point the S3 client at an S3-compatible server (MinIO, LocalStack)
  // for local development. Leave unset to use AWS.
  S3_ENDPOINT: process.env.S3_ENDPOINT || undefined,
  // AI resume analysis. Without a key the analysis endpoints answer 503 and
  // everything else keeps working.
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-5.4-nano',
  OPENAI_EMBEDDING_MODEL:
    process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  // Analyses one user may start in 24 hours (each one costs money).
  AI_DAILY_LIMIT: Number(process.env.AI_DAILY_LIMIT) || 20,
};

for (const key in requiredConfigs) {
  if (requiredConfigs[key] == null) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

module.exports = {
  ...optionalConfigs,
  ...requiredConfigs,
};
