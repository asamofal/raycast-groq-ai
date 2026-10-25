import { getPreferenceValues } from "@raycast/api";

type StreamChunk = {
  choices: { delta: { content?: string | null } }[];
};

type ErrorResponse = {
  error?: { message?: string };
};

export type ChatMessage = {
  role: "system" | "user";
  content: string;
};

type StreamCompletionOptions = {
  messages: ChatMessage[];
  temperature: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
};

const parseSseLine = (line: string) => {
  if (!line.startsWith("data:")) {
    return "";
  }

  const data = line.slice(5).trim();
  if (data === "" || data === "[DONE]") {
    return "";
  }

  const chunk = JSON.parse(data) as StreamChunk;

  return chunk.choices[0]?.delta.content ?? "";
};

export const streamCompletion = async ({ messages, temperature, signal, onDelta }: StreamCompletionOptions) => {
  const { apiKey, model } = getPreferenceValues<Preferences>();

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      stream: true,
      ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
    }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => ({}))) as ErrorResponse;
    throw new Error(body.error?.message ?? `Groq API returned ${response.status}`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const delta = parseSseLine(line);
      if (delta) {
        onDelta(delta);
      }
    }
  }
};
