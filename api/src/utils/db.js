const mongoose = require('mongoose');
const logger = require('./logger');
const config = require('./config');

const connectDB = async () => {
  try {
    await mongoose.connect(config.MONGODB_URI);
    logger.info('DB connected');
  } catch (err) {
    logger.error('DB connection failed', { err });
    // none 0 exit code means error exit
    process.exit(1);
  }
};

module.exports = connectDB;
