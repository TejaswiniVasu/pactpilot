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
    const prompt = [
      "Extract the required contact field.",
      "Ocean Inn requires an email address. Field: email",
      "Hill Lodge requires a phone number. Field: phone",
      "City Resort needs an email address for reservations. Field: email",
      data.requirement + " Field:",
    ].join("\n");
    const inputs = generator.tokenizer(prompt);
    const result = await generator.model(inputs);
    const scores = result.logits.data;
    const start = scores.length - result.logits.dims.at(-1);
    const candidates = ["phone", "email"].map((field) => {
      const token = generator.tokenizer.encode(" " + field, {
        add_special_tokens: false,
      })[0];
      return { field, score: scores[start + Number(token)] };
    });
    if (!candidates.every((c) => Number.isFinite(c.score)))
      throw Error("Invalid model scores");
    candidates.sort((a, b) => b.score - a.score);
    postMessage({ text: candidates[0].field });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
