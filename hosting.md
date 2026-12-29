# GitHub Pages deployment

The main branch contains the local Node service and browser sources. The gh-pages branch contains only generated static assets. All four public networks share a GitHub Pages origin. A path is a logical network address, not a browser security boundary. Use the local Node setup to demonstrate separate origins and the cross-origin consent dialogs. Do not enter sensitive data.

To reproduce the public build, start in the source directory with Node 22+ and set the two environment variables below. Use a fresh output directory. Change all four URLs when deploying to another account.

```powershell
$env:PAGES_OUTPUT = "../pages-build"
$env:ORIGINS = "https://tejaswinivasu.github.io/pactpilot,https://tejaswinivasu.github.io/pactpilot/stay,https://tejaswinivasu.github.io/pactpilot/transit,https://tejaswinivasu.github.io/pactpilot/explore"
node server.js
Remove-Item Env:PAGES_OUTPUT
Remove-Item Env:ORIGINS
```

Publish the contents of pages-build to the root of the gh-pages branch. Ensure .nojekyll is included. This build changes simulated writes to browser-local storage. The Node journal stays off the public website.

## Verification

- Run npm test and the two browser tests described in README.md for the local service.
- Visit the deployed workspace. Select Explain locally, then Run local model. The quantized SmolLM2-135M-Instruct model scores the contact labels phone and email. A worker compares language-model logits and the UI checks the predicted field against Palm Cove’s catalog entry. Only the offer requirement enters this inference. The phone disclosure policy is enforced independently.
- Run the official checker at https://github.com/cognizant-ai-labs/agentic-web with the public assistant URL and --scripted-only. Stage-1-public.txt records this run. The checker intercepts provider requests. It cannot confirm the availability of paid model APIs.
- For a manual check of the coordinator with a remote model, select AI assistant and supply a compatible test key in model settings. The key-free extraction worker is separate from this provider-backed network chat.

The browser fetches Transformers.js 3.8.1 and ONNX Runtime from jsDelivr and the SmolLM2 weights and tokenizer from https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct on demand. These artifacts are not redistributed in the repository.

