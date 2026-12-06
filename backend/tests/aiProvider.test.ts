import assert from 'node:assert/strict';
import test from 'node:test';
import { getAIRequest, getAIResponseText } from '../lib/aiProvider';

test('builds a Gemini request using the API key header and extracts generated text', () => {
  const request = getAIRequest('gemini', 'gemini-3.5-flash-lite', 'test-key', 'System context', 'User prompt');
  assert.equal(request.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.equal(request.headers['x-goog-api-key'], 'test-key');
  assert.equal(new URL(request.url).search, '');
  assert.deepEqual(request.body, {
    systemInstruction: { parts: [{ text: 'System context' }] },
    contents: [{ role: 'user', parts: [{ text: 'User prompt' }] }]
  });
  assert.equal(getAIResponseText('gemini', {
    candidates: [{ content: { parts: [{ text: 'Hello' }, { text: ' there' }] } }]
  }), 'Hello there');
});
