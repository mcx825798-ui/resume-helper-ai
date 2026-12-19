process.env.MONGODB_URI = 'mongodb://placeholder';
process.env.JWT_SECRET = 'XXX';
process.env.S3_BUCKET = 'XXX';
process.env.CLOUDFRONT_DOMAIN = 'XXX';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// integration test
let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  // Jest cannot run the dynamic import() the MongoDB driver uses to load its default `os` adapter
  // (7.9+). The driver swallows that error and sends an empty handshake, which the server rejects.
  // Handing it the module directly avoids the import. Production runs in plain Node and is unaffected.
  await mongoose.connect(mongoServer.getUri(), { runtimeAdapters: { os: require('os') } });
});

afterEach(async () => {
  // deleteMany
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.connection.close();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
