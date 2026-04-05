/**
 * mlService.js
 * Node.js helper that calls the Flask ML microservice.
 * Import this wherever you need a priority prediction.
 */

const http = require("http");

const ML_HOST = process.env.ML_HOST || "localhost";
const ML_PORT = process.env.ML_PORT || 5001;

/**
 * Call the Flask /predict endpoint.
 * @param {string} text  — the care request description
 * @returns {Promise<{ priority: string, confidence: number, probabilities: object }>}
 */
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
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error("Invalid JSON from ML service: " + data));
        }
      });
    });

    req.on("error", (err) => {
      // If ML service is down, fall back gracefully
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

/**
 * Batch predict for multiple texts at once.
 * @param {string[]} texts
 * @returns {Promise<Array<{ priority: string, confidence: number, probabilities: object }>>}
 */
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
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error("Invalid JSON from ML service"));
        }
      });
    });

    req.on("error", (err) => {
      console.error("[mlService] Flask ML service unreachable:", err.message);
      // Return Low for all on failure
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

module.exports = { predictPriority, predictPriorityBatch };
