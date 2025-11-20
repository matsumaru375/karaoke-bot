import crypto from "crypto";
import getRawBody from "raw-body";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  // GET などはテスト用に 200 を返すだけ
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, hint: "POST /api/webhook のみ対応" });
  }

  try {
    // 生ボディ取得（署名検証に必須）
    const rawBody = await getRawBody(req);
    const signature = req.headers["x-line-signature"];
    const channelSecret = process.env.LINE_CHANNEL_SECRET;

    if (!channelSecret) {
      console.error("❌ LINE_CHANNEL_SECRET が設定されていません");
      return res.status(500).send("Server config error");
    }

    // HMAC-SHA256 で署名を生成 → base64
    const expected = crypto
      .createHmac("SHA256", channelSecret)
      .update(rawBody)
      .digest("base64");

    if (signature !== expected) {
      console.error("❌ Signature mismatch");
      console.error("expected:", expected);
      console.error("received:", signature);
      return res.status(401).send("Unauthorized");
    }

    // ここまで来たら署名OK
    const body = JSON.parse(rawBody.toString());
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

// LINE 返信処理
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

  if (!response.ok) {
    console.error("❌ LINE reply API error");
  } else {
    console.log("✅ Reply sent successfully:", text);
  }
}
