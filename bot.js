const TelegramBot = require('node-telegram-bot-api');
const { smartTranslate, chat, resetChat } = require('./services');

const BTN_CHAT = '💬 Gaplashish';
const BTN_WORD = "📖 So'z tarjima";

const keyboard = {
  reply_markup: {
    keyboard: [[{ text: BTN_CHAT }, { text: BTN_WORD }]],
    resize_keyboard: true,
  },
};

function escapeMarkdown(str = '') {
  return String(str).replace(/([_*`\[])/g, '\\$1');
}

function startBot(token) {
  const bot = new TelegramBot(token, { polling: true });
  const modes = new Map(); // userId -> 'chat' | 'word'
  const busyUsers = new Set(); // bir vaqtda ko'p so'rov yuborishni cheklash

  bot.on('polling_error', (e) => {
    console.error('Polling xatosi:', e.message);
  });

  bot.onText(/^\/start/, (msg) => {
    const id = msg.from.id;
    modes.delete(id);
    resetChat(id);

    const safeName = escapeMarkdown(msg.from.first_name || "do'st");
    bot.sendMessage(
      msg.chat.id,
      `Salom, ${safeName}! 👋\n\nMen ikki rejimda ishlayman:\n\n💬 *Gaplashish* — menga yozing, men siz bilan suhbatlashaman (tarjima qilmayman).\n📖 *So'z tarjima* — so'z yoki gap yozing, tarjimasini ko'rsataman.\n\nQuyidagi tugmalardan birini tanlang 👇`,
      { parse_mode: 'Markdown', ...keyboard }
    );
  });

  bot.on('message', async (msg) => {
    const rawText = msg.text;
    if (!rawText || rawText.startsWith('/')) return;

    const text = rawText.trim();
    if (!text) return;

    const id = msg.from.id;
    const chatId = msg.chat.id;

    if (text === BTN_CHAT) {
      modes.set(id, 'chat');
      resetChat(id);
      return bot.sendMessage(
        chatId,
        '💬 *Gaplashish rejimi yoqildi!*\nIstalgan tilda yozing, suhbatlashamiz. Masalan: _Hello, how are you?_',
        { parse_mode: 'Markdown', ...keyboard }
      );
    }

    if (text === BTN_WORD) {
      modes.set(id, 'word');
      return bot.sendMessage(
        chatId,
        "📖 *So'z tarjima rejimi yoqildi!*\nSo'z yoki gap yozing. Masalan: _book_ yoki _kitob_",
        { parse_mode: 'Markdown', ...keyboard }
      );
    }

    const mode = modes.get(id);
    if (!mode) {
      return bot.sendMessage(chatId, 'Avval rejimni tanlang 👇', keyboard);
    }

    if (busyUsers.has(id)) {
      return bot.sendMessage(chatId, '⏳ Oldingi xabaringizga javob tayyorlanyapti, biroz kuting...', keyboard);
    }

    busyUsers.add(id);
    try {
      await bot.sendChatAction(chatId, 'typing');

      if (mode === 'chat') {
        const answer = await chat(id, text);
        await bot.sendMessage(chatId, answer, keyboard);
      } else {
        const r = await smartTranslate(text);
        let out = `${text} = ${r.result}`;
        if (Array.isArray(r.alternatives) && r.alternatives.length > 1) {
          out += `\n\n🔁 Boshqa variantlar: ${r.alternatives.join(', ')}`;
        }
        await bot.sendMessage(chatId, out, keyboard);
      }
    } catch (e) {
      console.error('Bot xatosi:', e.message);
      const errMsg = e.message || '';

      if (errMsg.includes('402')) {
        await bot.sendMessage(
          chatId,
          "⚠️ AI xizmati limiti/balansi tugagan (402). `.env` faylida ishlaydigan AI API kaliti va manzilini tekshiring.",
          keyboard
        );
      } else if (errMsg.includes('400')) {
        await bot.sendMessage(
          chatId,
          "⚠️ AI so'rovida xatolik (400). `.env` faylidagi `AI_MODEL` yoki `AI_API_URL` sozlamasini tekshiring.",
          keyboard
        );
      } else {
        await bot.sendMessage(
          chatId,
          "⚠️ Xatolik yuz berdi, birozdan so'ng qayta urinib ko'ring.",
          keyboard
        );
      }
    } finally {
      busyUsers.delete(id);
    }
  });

  return bot;
}

module.exports = { startBot };