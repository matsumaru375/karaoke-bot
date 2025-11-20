// api/webhook.js

import getRawBody from "raw-body";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  // ✅ LINEの「検証」ボタンやブラウザアクセス用
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, hint: "POST /api/webhook のみ対応" });
  }

  try {
    // 生ボディ取得（署名は今回はチェックしない）
    const rawBody = await getRawBody(req);
    const body = JSON.parse(rawBody.toString());
    console.log("📩 Incoming event:", body);

    const events = body.events || [];

    for (const event of events) {
      if (event.type === "message" && event.message.type === "text") {
        const userMessage = event.message.text.trim();
        const replyToken = event.replyToken;

        let replyText = `🎤 カラオケBOT：『${userMessage}』ですね！`;

        // 簡単なテスト用パターン
        if (userMessage === "テスト") {
          replyText = "✅ カラオケBOTテストOKです！";
        } else if (userMessage === "こんにちは") {
          replyText =
            "こんにちは😊 カラオケPenny botです！\n「テスト」「おすすめ」と送ってみてください🎶";
        } else if (userMessage === "おすすめ" || userMessage === "今日のおすすめ") {
          replyText =
            "🎤 今日のカラオケおすすめ\n" +
            "・ハナミズキ / 一青窈\n" +
            "・津軽海峡冬景色 / 石川さゆり\n" +
            "・川の流れのように / 美空ひばり";
        }

        await replyMessage(replyToken, replyText);
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("⚠️ Webhook Error:", err);
    return res.status(500).send("Internal Server Error");
  }
}

async function replyMessage(replyToken, text) {
  const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;

  if (!channelAccessToken) {
    console.error("❌ LINE_CHANNEL_ACCESS_TOKEN が設定されていません");
    return;
  }

  const response = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${channelAccessToken}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: "text", text }],
    }),
  });

  const result = await response.text();
  console.log("🪄 LINE reply API status:", response.status);
  console.log("🪄 LINE reply API result:", result);
}
