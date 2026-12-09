
const http = require("http");

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.GEMINI_API_KEY;

const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.url === "/health" && req.method === "GET") {
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (req.url !== "/analyze" || req.method !== "POST") {
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found" }));
    return;
  }

  if (!API_KEY) {
    res.writeHead(500);
    res.end(JSON.stringify({ error: "Server API key missing" }));
    return;
  }

  try {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 12 * 1024 * 1024) {
        res.writeHead(413);
        return res.end(JSON.stringify({ error: "Image too large" }));
      }
    }

    const data = JSON.parse(body);
    const { imageBase64, mimeType } = data;

    if (!imageBase64 ||
        !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: "Invalid image" }));
    }

    const result = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: imageBase64
                }
              },
              {
                text: "Hãy phân tích ảnh bài tập của học sinh bằng tiếng Việt. Chỉ ra câu nào có dấu hiệu sai hoặc chưa chắc chắn, giải thích lý do và hướng dẫn từng bước để học sinh tự sửa. Không tiết lộ đáp án cuối cùng. Nếu ảnh mờ hoặc không đọc được, hãy nói rõ. Không tự bịa nội dung đề."
              }
            ]
          }]
        })
      }
    );

    const response = await result.json();

    if (!result.ok) {
      res.writeHead(502);
      return res.end(JSON.stringify({
        error: "Gemini API error",
        details: response.error?.message || "Unknown error"
      }));
    }

    const answer =
      response.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n") || "AI chưa tạo được kết quả.";

    res.end(JSON.stringify({ result: answer }));

  } catch (error) {
    res.writeHead(500);
    res.end(JSON.stringify({ error: "Server error" }));
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("StudyGuard AI server is running");
});
