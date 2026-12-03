import { streamMessage } from "@lovable.dev/ai-gateway";

/** Both gift generators share the native Messages contract and consume the full stream. */
export async function generateGiftText(prompt: string): Promise<string> {
  const runId = crypto.randomUUID();
  try {
    const stream = await streamMessage(
      {
        model: "anthropic/claude-haiku-5-5",
        // Messages requires a budget. This comfortably fits eight gifts and their reasons.
        max_tokens: 4096,
        thinking: { type: "disabled" },
        messages: [{ role: "user", content: prompt }],
      },
      { maxRetries: 0, runId },
    );
    let text = "";
    for await (const event of stream) {
      if (event.type === "content_block_start" && event.content_block.type === "text") {
        text += event.content_block.text;
      } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text;
      }
    }
    return text;
  } catch (error) {
    console.error("Gift generation failed", { runId });
    throw error;
  }
}