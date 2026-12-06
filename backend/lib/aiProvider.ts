export type AIProvider = 'gemini' | 'openai';

type AIRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

export function getAIRequest(
  provider: AIProvider,
  model: string,
  apiKey: string,
  systemPrompt: string,
  userMessage: string
): AIRequest {
  if (provider === 'gemini') {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }]
      }
    };
  }

  return {
    url: 'https://api.openai.com/v1/chat/completions',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ]
    }
  };
}

export function getAIResponseText(provider: AIProvider, result: unknown): string {
  if (!result || typeof result !== 'object') return '';

  if (provider === 'gemini') {
    const candidates = (result as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates;
    return candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || '';
  }

  const choices = (result as { choices?: Array<{ message?: { content?: string } }> }).choices;
  return choices?.[0]?.message?.content || '';
}
