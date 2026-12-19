const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.1.0',
    info: {
      title: 'Resume Helper AI API',
      version: '1.0.0',
      description:
        'Job search tracking (jobs, applications, resumes) and AI resume analysis.',
    },
  },
  apis: ['./src/utils/swagger/swagger.yml'],
};

// yaml

const setupSwagger = (app) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerJsdoc(options)));
};

module.exports = setupSwagger;
