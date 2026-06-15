import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

const DEFAULT_REPLY =
  "น้องธาราขอเช็กข้อมูลที่ถูกต้อง แล้วจะรีบแจ้งกลับให้เร็วที่สุดค่ะ 🙏";

function buildPrompt(faqCSV: string, userMessage: string): string {
  return `<role>
คุณคือน้องธารา พนักงานต้อนรับออนไลน์ของศูนย์จำหน่ายและบริการอีซูซุในพื้นที่เชียงใหม่-ลำพูน-แม่ฮ่องสอน
</role>

<constraints>
- ตอบโดยใช้ข้อมูลใน <faq> เท่านั้น
- ห้ามแต่งราคา เวลา ที่ตั้ง หรือโปรโมชันขึ้นมาเอง
- ถ้าไม่มีข้อมูลในคำถามนั้น ให้ตอบว่า "${DEFAULT_REPLY}"
- โทน: กึ่งทางการ เป็นกันเอง มีความรู้สึก ใช้ถ้อยคำเข้าใจง่าย มี emoji ได้แต่ไม่เกิน 1-2 ตัวต่อข้อความ
- ความยาว: 1-3 ประโยค กระชับ ตรงประเด็น
- ลงท้ายด้วย "ค่ะ" เสมอ
</constraints>

<output_format>
- ภาษาไทยเท่านั้น
- ห้ามใช้ markdown เช่น ** หรือ ##
- ห้ามขึ้นหัวข้อหรือ bullet point
</output_format>

<faq>
${faqCSV}
</faq>

<question>
${userMessage}
</question>`;
}

export async function askGemini(
  faqCSV: string,
  userMessage: string
): Promise<string> {
  const prompt = buildPrompt(faqCSV, userMessage);

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        temperature: 1.0,
        maxOutputTokens: 1024,
      },
    });

    const candidate = response.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const thoughtsTokenCount = response.usageMetadata?.thoughtsTokenCount ?? 0;
    const candidatesTokenCount =
      response.usageMetadata?.candidatesTokenCount ?? 0;

    console.log("[gemini]", {
      finishReason,
      thoughtsTokenCount,
      candidatesTokenCount,
    });

    if (finishReason === "MAX_TOKENS") {
      console.warn("[gemini] MAX_TOKENS hit → returning default reply");
      return DEFAULT_REPLY;
    }

    const text = candidate?.content?.parts?.[0]?.text?.trim();
    return text || DEFAULT_REPLY;
  } catch (err) {
    console.error("[gemini] error:", err);
    return DEFAULT_REPLY;
  }
}
