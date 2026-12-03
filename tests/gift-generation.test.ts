import { describe, expect, it, mock } from "bun:test";

let failure: Error | undefined;
const requests: { payload: unknown; options: unknown }[] = [];
mock.module("@lovable.dev/ai-gateway", () => ({
  streamMessage: async (payload: unknown, options: unknown) => {
    requests.push({ payload, options });
    return (async function* () {
      yield { type: "content_block_start", content_block: { type: "text", text: "" } };
      yield { type: "content_block_delta", delta: { type: "text_delta", text: '{"ideas":[' } };
      if (failure) throw failure;
      yield { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "not output" } };
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "]}" } };
      yield { type: "message_stop" };
    })();
  },
}));

const { generateGiftText } = await import("../src/lib/gift-generation.server");

describe("approved gift model migration", () => {
  it("uses Claude Haiku 5.5 on Messages and preserves the prompt and no-retry behavior", async () => {
    expect(await generateGiftText("Eight gift reasons." )).toBe('{"ideas":[]}');
    expect(requests[0]?.payload).toEqual({
      model: "anthropic/claude-haiku-5-5",
      max_tokens: 4096,
      thinking: { type: "disabled" },
      messages: [{ role: "user", content: "Eight gift reasons." }],
    });
    expect(requests[0]?.options).toMatchObject({ maxRetries: 0, runId: expect.any(String) });
  });

  it("propagates a streaming failure instead of returning partial JSON or replaying generation", async () => {
    failure = new Error("stream failed");
    const count = requests.length;
    await expect(generateGiftText("Eight gifts.")).rejects.toThrow("stream failed");
    expect(requests.length).toBe(count + 1);
    failure = undefined;
  });
});