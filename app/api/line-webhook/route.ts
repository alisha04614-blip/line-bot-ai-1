import { NextRequest, NextResponse } from "next/server";
import {
  Client,
  validateSignature,
  WebhookEvent,
  TextMessage,
} from "@line/bot-sdk";
import { fetchFAQ } from "@/lib/sheet";
import { askGemini } from "@/lib/gemini";

const DEFAULT_REPLY =
  "น้องธาราขอเช็กข้อมูลที่ถูกต้อง แล้วจะรีบแจ้งกลับให้เร็วที่สุดค่ะ 🙏";

const lineClient = new Client({
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN!,
});

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-line-signature") ?? "";

  const isValid = validateSignature(
    rawBody,
    process.env.LINE_CHANNEL_SECRET!,
    signature
  );
  if (!isValid) {
    console.warn("[webhook] invalid signature");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = JSON.parse(rawBody);
  const events: WebhookEvent[] = body.events ?? [];

  await Promise.all(
    events.map(async (event) => {
      if (event.type !== "message" || event.message.type !== "text") return;

      const userMessage = event.message.text;
      const replyToken = event.replyToken;

      let replyText = DEFAULT_REPLY;

      try {
        const faqCSV = await fetchFAQ();
        replyText = await askGemini(faqCSV, userMessage);
      } catch (err) {
        console.error("[webhook] processing error:", err);
        replyText = DEFAULT_REPLY;
      }

      try {
        const message: TextMessage = { type: "text", text: replyText };
        await lineClient.replyMessage(replyToken, message);
      } catch (err) {
        // log but don't throw — prevents LINE retry loop
        console.error("[webhook] LINE reply error:", err);
      }
    })
  );

  return NextResponse.json({ status: "ok" });
}
