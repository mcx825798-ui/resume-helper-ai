const config = require('../../utils/config');
const { getClient, isAiConfigured } = require('../client');

describe('isAiConfigured', () => {
  const original = { key: config.OPENAI_API_KEY };
  afterEach(() => {
    config.OPENAI_API_KEY = original.key;
  });

  it('needs an API key', () => {
    config.OPENAI_API_KEY = undefined;
    expect(isAiConfigured()).toBe(false);
    expect(() => getClient()).toThrow(/not configured/);

    config.OPENAI_API_KEY = 'sk-test';
    expect(isAiConfigured()).toBe(true);
  });
});
