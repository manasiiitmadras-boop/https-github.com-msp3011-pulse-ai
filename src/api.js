import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import {
  ANTHROPIC_MODEL,
  SECURE_STORE_KEY,
  CARDS_PER_GENERATION,
  ALL_TOPICS,
  TOPIC_LABELS,
} from './constants';

// ─── Key Management ───────────────────────────────────────────────────────────

export async function getApiKey() {
  try {
    return await SecureStore.getItemAsync(SECURE_STORE_KEY);
  } catch {
    return null;
  }
}

export async function saveApiKey(key) {
  await SecureStore.setItemAsync(SECURE_STORE_KEY, key);
}

export async function deleteApiKey() {
  await SecureStore.deleteItemAsync(SECURE_STORE_KEY);
}

export function validateKeyFormat(key) {
  return typeof key === 'string' && key.startsWith('sk-ant-');
}

// ─── Personalization Profile ──────────────────────────────────────────────────

export function buildProfile(swipeHistory) {
  const topicScores = {};
  ALL_TOPICS.forEach((t) => (topicScores[t] = 0));

  swipeHistory.forEach(({ topic, direction }) => {
    if (!topicScores.hasOwnProperty(topic)) return;
    topicScores[topic] += direction === 'right' ? 1 : -0.5;
  });

  const sorted = Object.entries(topicScores)
    .sort((a, b) => b[1] - a[1])
    .map(([topic, score]) => ({ topic, label: TOPIC_LABELS[topic], score: Math.round(score * 10) / 10 }));

  const preferred = sorted.filter((t) => t.score > 0).map((t) => t.topic);
  const avoided = sorted.filter((t) => t.score < 0).map((t) => t.topic);

  return { topicScores: sorted, preferred, avoided, totalSwipes: swipeHistory.length };
}

function profileToString(profile) {
  if (profile.totalSwipes === 0) {
    return 'New user — no swipe history yet. Distribute topics evenly.';
  }
  const lines = ['User swipe profile:'];
  profile.topicScores.forEach(({ label, score }) => {
    const bar = score > 0 ? `+${score}` : `${score}`;
    lines.push(`  ${label}: ${bar}`);
  });
  if (profile.preferred.length) lines.push(`Preferred: ${profile.preferred.join(', ')}`);
  if (profile.avoided.length) lines.push(`Avoided: ${profile.avoided.join(', ')}`);
  return lines.join('\n');
}

// ─── Card Generation ──────────────────────────────────────────────────────────

export async function generateCards({ swipeHistory, selectedTopics, existingHeadlines = [] }) {
  const key = await getApiKey();
  if (!key) {
    Alert.alert('API Key Required', 'Please add your Anthropic API key in Settings to generate cards.');
    return null;
  }

  const profile = buildProfile(swipeHistory);
  const topicFilter =
    selectedTopics && selectedTopics.length > 0
      ? `Focus ONLY on these topics: ${selectedTopics.map((t) => TOPIC_LABELS[t] || t).join(', ')}.`
      : `Balance across all 5 topics, weighting toward preferred topics.`;

  const avoidList =
    existingHeadlines.length > 0
      ? `\n\nAvoid duplicating these existing headlines:\n${existingHeadlines.slice(0, 20).join('\n')}`
      : '';

  const systemPrompt = `You are a JSON API. Return ONLY a valid JSON array with no markdown, no explanation, no code fences. Each element must have exactly these fields:
- "headline": string, max 12 words, present tense, specific and informative
- "body": string, 2-4 sentences, max 80 words, factual, cite data where possible
- "source": string, realistic publication name (e.g. "MIT Technology Review", "The Verge", "Wired")
- "topic": string, one of exactly: technical, enterprise, governance, business, frameworks

Topics:
- technical = AI infrastructure, models, architectures, APIs, hardware
- enterprise = AI adoption, corporate strategy, ROI, workforce
- governance = regulation, policy, ethics, safety frameworks
- business = market trends, funding, startup landscape, revenue
- frameworks = LangChain, agents, RAG, prompt engineering, tooling`;

  const userPrompt = `Generate ${CARDS_PER_GENERATION} flashcards about current AI trends and developments.

${topicFilter}

${profileToString(profile)}${avoidList}

Return ONLY the JSON array.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 1200,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API error ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const text = data.content?.[0]?.text?.trim();
    if (!text) throw new Error('Empty response from API');

    // Strip markdown code fences if model disobeys
    const cleaned = text.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();
    const cards = JSON.parse(cleaned);

    if (!Array.isArray(cards)) throw new Error('Response is not an array');

    return cards.map((card, i) => ({
      id: `gen_${Date.now()}_${i}`,
      headline: String(card.headline || '').trim(),
      body: String(card.body || '').trim(),
      source: String(card.source || 'AI Weekly').trim(),
      topic: ALL_TOPICS.includes(card.topic) ? card.topic : ALL_TOPICS[i % ALL_TOPICS.length],
    }));
  } catch (err) {
    console.error('[generateCards]', err);
    Alert.alert('Generation Failed', err.message || 'Could not generate cards. Check your API key and connection.');
    return null;
  }
}

// ─── Chat (Streaming) ─────────────────────────────────────────────────────────

export async function streamChat({ card, conversation, swipeHistory, onChunk, onDone, onError }) {
  const key = await getApiKey();
  if (!key) {
    Alert.alert('API Key Required', 'Please add your Anthropic API key in Settings to use Ask AI.');
    return;
  }

  const profile = buildProfile(swipeHistory);

  const systemPrompt = `You are Pulse AI — a concise, expert AI learning coach. Your role is to help users deeply understand AI concepts covered in their flashcard feed.

Guidelines:
- Responses are 2-3 paragraphs max, prose only (no bullet lists, no headers)
- Use **bold** for key terms and concepts on first mention
- Be direct, specific, and use concrete examples or numbers when possible
- Assume the user has technical curiosity but may not be an ML engineer
- Do not repeat the card content verbatim — add depth and context

Current user profile:
${profileToString(profile)}`;

  const cardContext = card
    ? `Current flashcard context:\nTopic: ${TOPIC_LABELS[card.topic] || card.topic}\nHeadline: ${card.headline}\nBody: ${card.body}\nSource: ${card.source}`
    : 'No specific card context.';

  const messages = [
    { role: 'user', content: cardContext },
    { role: 'assistant', content: 'Got it — I have the card context. What would you like to explore?' },
    ...conversation,
  ];

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 800,
        system: systemPrompt,
        messages,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API error ${response.status}: ${errText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep incomplete line

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (jsonStr === '[DONE]') continue;
        try {
          const evt = JSON.parse(jsonStr);
          if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta') {
            const chunk = evt.delta.text;
            fullText += chunk;
            onChunk(chunk, fullText);
          }
        } catch {
          // ignore parse errors for SSE
        }
      }
    }

    onDone(fullText);
  } catch (err) {
    console.error('[streamChat]', err);
    onError(err.message || 'Chat failed. Check your API key and connection.');
  }
}

// ─── Key Validation via API ───────────────────────────────────────────────────

export async function validateApiKey(key) {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });
    return response.status !== 401 && response.status !== 403;
  } catch {
    return false;
  }
}
