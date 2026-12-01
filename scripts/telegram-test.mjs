// Sends one test message through the Telegram bot to check the token and channel setup.
//
// Usage (reads TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID from .env.local):
//   npm run telegram:test                  posts to the channel in TELEGRAM_CHANNEL_ID
//   npm run telegram:test -- --chat 123    sends to another chat id instead
//                                          (a user must have started the bot first)
//   npm run telegram:test -- --dry-run     prints what would be sent, sends nothing

import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    chat: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = values.chat ?? process.env.TELEGRAM_CHANNEL_ID;

if (!token || !chatId) {
  console.error(
    "TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL_ID must be set in .env.local (or pass --chat <id>).",
  );
  process.exit(1);
}

const text = [
  "🧪 BloodLink test message",
  `Time: ${new Date().toISOString()}`,
  "If you can read this, the bot can post to this chat.",
].join("\n");

if (values["dry-run"]) {
  console.log(`Dry run: would send to chat ${chatId}:\n${text}`);
  process.exit(0);
}

const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
  signal: AbortSignal.timeout(15_000),
});
const body = await response.json().catch(() => ({ ok: false, description: "non-JSON response" }));

if (!body.ok) {
  console.error(`Telegram refused the message (${body.error_code ?? response.status}): ${body.description}`);
  process.exit(1);
}

const chat = body.result.chat;
console.log(
  `Sent. message_id=${body.result.message_id} chat_id=${chat.id} chat=${chat.title ?? chat.first_name ?? chat.type}`,
);
