import Anthropic from '@anthropic-ai/sdk';
import { AppError } from './errors.js';
import { aiCalls } from './metrics.js';

// Provider-neutral. AI_PROVIDER=anthropic talks to Claude; AI_PROVIDER=openai talks to anything with an
// OpenAI-compatible /chat/completions: OpenAI, Gemini, Mistral, Groq, OpenRouter, a local Ollama...
const { AI_PROVIDER = 'anthropic', AI_KEY, AI_URL, AI_EFFORT = 'low' } = process.env;
const AI_MODEL = process.env.AI_MODEL || (AI_PROVIDER === 'anthropic' ? 'claude-opus-5-6' : '');
const TIMEOUT = 60000;

export const isAiConfigured = Boolean(AI_KEY && AI_MODEL && (AI_PROVIDER === 'anthropic' || AI_URL));

export const requireAi = (req, res, next) => next(isAiConfigured ? undefined : new AppError(503, 'AI_OFF'));

const providers = {
    async anthropic({ system, text, image, schema }) {
        const client = new Anthropic({ apiKey: AI_KEY, timeout: TIMEOUT, maxRetries: 1 });
        const content = [];
        if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.type, data: image.data } });
        content.push({ type: 'text', text });
        // If the safety checks decline by mistake, another model answers. Haiku has no such fallback.
        const fallback = /opus-5|sonnet-5-[56]|fable/.test(AI_MODEL) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {};
        const answer = await client.beta.messages.create({
            model: AI_MODEL,
            max_tokens: 16000,
            system,
            messages: [{ role: 'user', content }],
            output_config: { effort: AI_EFFORT, format: { type: 'json_schema', schema } },
            ...fallback
        });
        if (answer.stop_reason === 'refusal') throw new AppError(422, 'AI_REFUSED');
        if (answer.stop_reason !== 'end_turn') throw new Error(`stopped: ${answer.stop_reason}`);
        return answer.content.filter(({ type }) => type === 'text').map((block) => block.text).join('');
    },

    async openai({ system, text, image, schema }) {
        const content = [{ type: 'text', text }];
        if (image) content.push({ type: 'image_url', image_url: { url: `data:${image.type};base64,${image.data}` } });
        const response = await fetch(`${AI_URL.replace(/\/$/, '')}/chat/completions`, {
            method: 'POST',
            signal: AbortSignal.timeout(TIMEOUT),
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${AI_KEY}` },
            body: JSON.stringify({
                model: AI_MODEL,
                messages: [{ role: 'system', content: system }, { role: 'user', content }],
                response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } }
            })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
        const [choice] = (await response.json()).choices;
        if (choice.message.refusal) throw new AppError(422, 'AI_REFUSED');
        return choice.message.content;
    }
};

/**
 * Asks the model and returns an object of the given JSON schema.
 * image: { type: 'image/jpeg', data: base64 }. What users wrote goes into "text", never into "system".
 */
export const askJson = async (question) => {
    if (!isAiConfigured) throw new AppError(503, 'AI_OFF');
    try {
        const answer = JSON.parse(await providers[AI_PROVIDER](question));
        aiCalls.inc({ result: 'ok' });
        return answer;
    } catch (error) {
        aiCalls.inc({ result: 'failed' });
        if (error instanceof AppError) throw error;
        console.error('AI error:', error.message);
        throw new AppError(502, 'AI_FAILED');
    }
};
