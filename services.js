const TRANSLATE_URL = process.env.TRANSLATE_API_URL || 'https://translate.googleapis.com/translate_a/single';
const AI_URL = process.env.AI_API_URL || 'https://text.pollinations.ai/openai';

async function callTranslate(text, tl) {
  const url = `${TRANSLATE_URL}?client=gtx&sl=auto&tl=${tl}&dt=t&dt=bd&q=${encodeURIComponent(text)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Translate API xatosi: ' + res.status);
  const data = await res.json();
  return {
    result: (data[0] || []).map((s) => s[0]).join(''),
    detected: data[2],
    alternatives: ((data[1] && data[1][0] && data[1][0][1]) || []).slice(0, 4),
  };
}

// O'zbekcha bo'lsa -> inglizcha, boshqa tildan -> o'zbekcha
async function smartTranslate(text) {
  let r = await callTranslate(text, 'uz');
  let to = 'uz';
  if (r.detected === 'uz') {
    r = await callTranslate(text, 'en');
    to = 'en';
  }
  return { ...r, from: r.detected, to };
}

const histories = new Map();
const SYSTEM =
  "You are a friendly conversation partner inside a Telegram bot. Reply naturally and briefly (1-3 sentences) in the SAME language the user writes in. Never translate the user's message, just answer it like a human friend. Ask a short follow-up question when it fits.";

async function chat(userId, text) {
  const hist = histories.get(userId) || [];
  const messages = [{ role: 'system', content: SYSTEM }, ...hist, { role: 'user', content: text }];

  const headers = { 'Content-Type': 'application/json' };
  if (process.env.AI_API_KEY) headers.Authorization = 'Bearer ' + process.env.AI_API_KEY;

  const res = await fetch(AI_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'openai',
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error('AI API xato tafsiloti:', errText);
    throw new Error('AI API xatosi: ' + res.status);
  }

  const data = await res.json();
  const answer = data.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error("AI bo'sh javob qaytardi");

  hist.push({ role: 'user', content: text });
  hist.push({ role: 'assistant', content: answer });
  while (hist.length > 12) hist.shift();
  histories.set(userId, hist);
  return answer;
}

function resetChat(userId) {
  histories.delete(userId);
}

module.exports = { smartTranslate, chat, resetChat };