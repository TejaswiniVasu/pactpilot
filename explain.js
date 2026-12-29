let generator;
self.onmessage = async ({ data }) => {
  try {
    const { pipeline, env } =
      await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js");
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    generator ??= await pipeline(
      "text-generation",
      "HuggingFaceTB/SmolLM2-135M-Instruct",
      {
        dtype: "q8",
        device: "wasm",
        progress_callback: (e) => {
          if (e.status === "progress" && e.file.endsWith(".onnx"))
            postMessage({
              status: "Loading model · " + Math.round(e.progress) + "%",
            });
        },
      },
    );
    postMessage({ status: "Generating locally…" });
    const chat = [
      {
        role: "system",
        content:
          "Answer the question in one short sentence. Use only the facts given.",
      },
      {
        role: "user",
        content:
          "A traveler forbids sharing their phone number. The hotel requires a phone number. Why did the travel agent skip this hotel?",
      },
    ];
    const answer = await generator(chat, {
      max_new_tokens: 40,
      do_sample: false,
      return_full_text: false,
    });
    const text = answer[0].generated_text.at(-1).content;
    if (!text) throw Error("Empty generation");
    postMessage({ text });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
