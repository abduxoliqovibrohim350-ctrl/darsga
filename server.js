require('dotenv').config();
const express = require('express');
const path = require('path');
const { startBot } = require('./bot');
const { smartTranslate } = require('./services');

const app = express();
const PORT = process.env.PORT || 3000;
let botUsername = null;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/info', (req, res) => res.json({ username: botUsername }));

app.post('/api/translate', async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 300);
  if (!text) return res.status(400).json({ error: 'Matn kiriting' });
  try {
    const r = await smartTranslate(text);
    res.json(r);
  } catch (e) {
    res.status(500).json({ error: 'Tarjima xizmati ishlamadi' });
  }
});

app.listen(PORT, () => console.log(`🌐 Sayt: http://localhost:${PORT}`));

const token = process.env.BOT_TOKEN;
if (!token || token.startsWith('SHU_YERGA')) {
  console.warn('⚠️  .env faylida BOT_TOKEN ni qo\'ying, keyin qayta ishga tushiring.');
} else {
  const bot = startBot(token);
  bot.getMe().then((me) => {
    botUsername = me.username;
    console.log(`🤖 Bot ishga tushdi: @${me.username}`);
  }).catch((e) => console.error('Token xato bo\'lishi mumkin:', e.message));
}
