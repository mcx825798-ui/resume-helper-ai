const BadRequestException = require('../exceptions/badRequest.exception');
const ForbiddenException = require('../exceptions/forbidden.exception copy');
const logger = require('../utils/logger');
const {
  generatePresignedUpload,
  generatePresignedGetUrl,
} = require('../utils/s3');
const { ALLOWED_TYPES, MAX_FILE_SIZE, EXTENSION_MAP } = require('./constants');
const crypto = require('crypto');

const getPresignedUploadUrl = async (req, res) => {
  const { contentType, category } = req.body;
  const userId = req.user.id;

  const allowedTypes = ALLOWED_TYPES[category];
  if (!allowedTypes.includes(contentType)) {
    throw new BadRequestException('File type not allowed');
  }
  const maxFileSize = MAX_FILE_SIZE[category];
  const ext = EXTENSION_MAP[contentType] || '';
  const fileKey = `${category}/${req.user.id}/${crypto.randomUUID()}${ext}`;

  const { url, fields, expiresIn } = await generatePresignedUpload(
    fileKey,
    contentType,
    maxFileSize,
  );

  logger.info('Presigned upload URL generated', { userId, category, fileKey });

  res.json({
    success: true,
    data: {
      url,
      fields,
      fileKey,
      maxFileSize,
      expiresIn,
    },
  });
};

const getPresignedDownloadUrl = async (req, res) => {
  const { key } = req.query;
  const userId = req.user.id;
  // userId

  const parts = key.split('/');
  if (
    parts.length !== 3 ||
    !['avatar', 'resume'].includes(parts[0]) ||
    parts[1] !== userId
  ) {
    throw new ForbiddenException('No access permission');
  }

  const { url: downloadUrl, expiresIn } = await generatePresignedGetUrl(key);
  res.json({
    success: true,
    data: {
      downloadUrl,
      expiresIn,
    },
  });
};

module.exports = {
  getPresignedDownloadUrl,
  getPresignedUploadUrl,
};
