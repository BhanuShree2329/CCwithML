/**
 * mlService.js
 * - Priority prediction via Flask ML microservice
 * - Spam detection via Groq API (llama model)
 */

const http  = require("http");
const https = require("https");

const ML_HOST = process.env.ML_HOST || "localhost";
const ML_PORT = process.env.ML_PORT || 5001;

// ─────────────────────────────────────────────────────────────────────────────
// Priority prediction (Flask ML service)
// ─────────────────────────────────────────────────────────────────────────────

function predictPriority(text) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ text });
    const options = {
      hostname: ML_HOST,
      port: ML_PORT,
      path: "/predict",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (err) { reject(new Error("Invalid JSON from ML service: " + data)); }
      });
    });

    req.on("error", (err) => {
      console.error("[mlService] Flask ML service unreachable:", err.message);
      resolve({ priority: "Low", confidence: 0, probabilities: {} });
    });

    req.setTimeout(5000, () => {
      req.destroy();
      console.error("[mlService] Request timed out");
      resolve({ priority: "Low", confidence: 0, probabilities: {} });
    });

    req.write(body);
    req.end();
  });
}

function predictPriorityBatch(texts) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ texts });
    const options = {
      hostname: ML_HOST,
      port: ML_PORT,
      path: "/predict-batch",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (err) { reject(new Error("Invalid JSON from ML service")); }
      });
    });

    req.on("error", (err) => {
      console.error("[mlService] Flask ML service unreachable:", err.message);
      resolve(texts.map(() => ({ priority: "Low", confidence: 0, probabilities: {} })));
    });

    req.setTimeout(8000, () => {
      req.destroy();
      resolve(texts.map(() => ({ priority: "Low", confidence: 0, probabilities: {} })));
    });

    req.write(body);
    req.end();
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Spam Detection — uses Groq API (llama-3.3-70b-versatile)
// Checks if the description matches the selected care type
// ─────────────────────────────────────────────────────────────────────────────

const CARE_CATEGORIES = [
  "Medical Assistance",
  "Daily Living Support",
  "Companionship",
  "Transportation",
  "Meal Preparation",
  "Physical Therapy",
];

async function detectCareTypeSpam(helpType, description) {
  const apiKey = process.env.GROQ_API_KEY;

  console.log("\n[SPAM DETECTION] ==========================================");
  console.log("[SPAM DETECTION] Selected helpType :", helpType);
  console.log("[SPAM DETECTION] Description       :", description);
  console.log("[SPAM DETECTION] Groq key present  :", apiKey ? "YES (" + apiKey.substring(0, 10) + "...)" : "NO ❌");

  if (!apiKey) {
    console.warn("[SPAM DETECTION] ❌ GROQ_API_KEY not set — skipping");
    return { predictedCategory: helpType, confidence: 1, isSpam: false, reason: "No API key" };
  }

  const categories = CARE_CATEGORIES.join(", ");

  const prompt =
    `You are a care request classifier for a senior care platform.\n` +
    `Classify the following description into exactly one of these categories: ${categories}\n\n` +
    `Description: "${description.replace(/"/g, "'")}"\n\n` +
    `Reply ONLY with a valid JSON object, no markdown, no explanation, no extra text:\n` +
    `{"predictedCategory": "<category>", "confidence": <0.0-1.0>, "reason": "<one sentence>"}`;

  const requestBody = JSON.stringify({
    model: "llama-3.3-70b-versatile",
    max_tokens: 200,
    temperature: 0,
    messages: [
      {
        role: "system",
        content: "You are a JSON-only classifier. Always respond with a single valid JSON object and nothing else.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  return new Promise((resolve) => {
    const options = {
      hostname: "api.groq.com",
      port: 443,
      path: "/openai/v1/chat/completions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + apiKey,
        "Content-Length": Buffer.byteLength(requestBody),
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      console.log("[SPAM DETECTION] Groq HTTP status:", res.statusCode);
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        console.log("[SPAM DETECTION] Raw response:", data);
        try {
          const parsed = JSON.parse(data);

          if (parsed.error) {
            console.error("[SPAM DETECTION] ❌ Groq API error:", parsed.error.message);
            return resolve({ predictedCategory: helpType, confidence: 1, isSpam: false, reason: "API error" });
          }

          const text = parsed.choices?.[0]?.message?.content || "";
          console.log("[SPAM DETECTION] Model reply:", text);

          // Strip markdown fences if model wraps response
          const cleaned = text.replace(/```json\s*/g, "").replace(/```/g, "").trim();
          const result  = JSON.parse(cleaned);

          const predicted  = result.predictedCategory || helpType;
          const confidence = typeof result.confidence === "number" ? result.confidence : 0.5;
          const reason     = result.reason || "";
          const isSpam     = predicted.toLowerCase() !== helpType.toLowerCase() && confidence >= 0.5;

          console.log("[SPAM DETECTION] Predicted  :", predicted);
          console.log("[SPAM DETECTION] Confidence :", confidence);
          console.log("[SPAM DETECTION] IS SPAM    :", isSpam ? "YES ⚠️" : "NO ✅");
          console.log("[SPAM DETECTION] Reason     :", reason);
          console.log("[SPAM DETECTION] ==========================================\n");

          resolve({ predictedCategory: predicted, confidence, isSpam, reason });

        } catch (err) {
          console.error("[SPAM DETECTION] ❌ Parse error:", err.message, "| Raw:", data);
          resolve({ predictedCategory: helpType, confidence: 1, isSpam: false, reason: "Parse error" });
        }
      });
    });

    req.on("error", (err) => {
      console.error("[SPAM DETECTION] ❌ Network error:", err.message);
      resolve({ predictedCategory: helpType, confidence: 1, isSpam: false, reason: "Network error" });
    });

    req.setTimeout(12000, () => {
      req.destroy();
      console.error("[SPAM DETECTION] ❌ Timed out after 12s");
      resolve({ predictedCategory: helpType, confidence: 1, isSpam: false, reason: "Timeout" });
    });

    req.write(requestBody);
    req.end();
  });
}

module.exports = { predictPriority, predictPriorityBatch, detectCareTypeSpam };
