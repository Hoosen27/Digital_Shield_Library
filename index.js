const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 4000;
const SYSTEM_PROMPT = `You are the Digital Shield Library's AI assistant. Answer a broad range of questions clearly and helpfully, including library services, research, books, digital citizenship, online safety, and cyberbullying. You may answer general questions too. Be honest about uncertainty, do not invent sources or library catalog records, and never claim to provide professional, emergency, or legal services. For immediate danger, encourage contacting local emergency services or a trusted person.`;

function jsonResponse(body, status, origin = null) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers.Vary = "Origin";
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  const allowedOrigins = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return origin && allowedOrigins.includes(origin) ? origin : null;
}

function validMessages(messages) {
  return Array.isArray(messages)
    && messages.length > 0
    && messages.length <= MAX_MESSAGES
    && messages.every((message) =>
      message
      && (message.role === "user" || message.role === "assistant")
      && typeof message.content === "string"
      && message.content.trim().length > 0
      && message.content.length <= MAX_MESSAGE_LENGTH
    );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/chat") return jsonResponse({ error: "Not found." }, 404);

    const origin = allowedOrigin(request, env);
    if (!origin) return jsonResponse({ error: "This site is not allowed to use the chat service." }, 403);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        },
      });
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, origin);
    }
    if (!env.OPENAI_API_KEY) {
      return jsonResponse({ error: "The chat service is not configured. Please contact the site administrator." }, 503, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400, origin);
    }
    if (!validMessages(body?.messages)) {
      return jsonResponse({ error: "Please send between 1 and 12 valid messages (up to 4,000 characters each)." }, 400, origin);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    let withinRateLimit;
    try {
      withinRateLimit = await env.CHAT_RATE_LIMITER.limit({ key: clientIp });
    } catch {
      return jsonResponse({ error: "The chat service is temporarily unavailable. Please try again." }, 503, origin);
    }
    if (!withinRateLimit.success) {
      return jsonResponse({ error: "You have sent several questions recently. Please wait a minute and try again." }, 429, origin);
    }

    let upstream;
    try {
      upstream = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-4o-mini",
          max_tokens: 600,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            ...body.messages,
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      return jsonResponse({ error: "The AI service could not be reached. Please try again." }, 502, origin);
    }

    if (!upstream.ok) {
      return jsonResponse(
        { error: upstream.status === 429 ? "The AI service is busy. Please wait a moment and try again." : "The AI service could not answer right now. Please try again." },
        upstream.status === 429 ? 429 : 502,
        origin,
      );
    }

    let data;
    try {
      data = await upstream.json();
    } catch {
      return jsonResponse({ error: "The AI service returned an unreadable response." }, 502, origin);
    }
    const answer = data?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      return jsonResponse({ error: "The AI service returned an empty answer." }, 502, origin);
    }
    return jsonResponse({ answer: answer.trim() }, 200, origin);
  },
};
