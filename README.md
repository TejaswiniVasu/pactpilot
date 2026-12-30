# PactPilot

A browser-based travel sandbox for exploring consent across agentic websites.

[Launch the workspace](https://tejaswinivasu.github.io/pactpilot/) · [Open the network assistant](https://tejaswinivasu.github.io/pactpilot/?assistant=1) · [Deployment and verification](hosting.md)

**Public demo.** The GitHub Pages build serves three peers on distinct paths on a shared origin. It records simulated reservations in local storage. The local Node version uses four separate origins and a file-backed mock service. Both offer the same review and recovery flow.

**Live local model.** Select Explain locally in the phone protection notice. Run local model loads SmolLM2-135M-Instruct in a Web Worker, ranks phone and email against the demo offer text and checks the result against the catalog. The initial model download is about 140 MB plus the runtime. This feature works without a provider account. The separate network chat uses your selected provider.

**Public validation.** Both the [workspace](Stage-1-workspace.txt) and the [direct assistant entry](https://tejaswinivasu.github.io/pactpilot/?assistant=1) passed the official Stage 1 scripted check. See [the report](Stage-1-public.txt). The hosted chat test used scripted responses. The local language model extraction ran with real weights.

## Run

Use Node.js 22 or newer. No npm install is needed to run the app. On Windows double-click **Start PactPilot.cmd**, or run `npm start` in this folder. Leave the terminal open. Visit http://127.0.0.1:4310/ in Chrome. Use that exact host, since browser origins include the hostname. Stop all four sites with Ctrl+C.

| Origin | Network |
| --- | --- |
| http://127.0.0.1:4310 | coordinator |
| http://127.0.0.1:4311 | stay |
| http://127.0.0.1:4312 | transit |
| http://127.0.0.1:4313 | explore |

Each publishes /agent-manifest.json, /links.json, /NAME.network.json, /offers.json and /runtime/index.js. The project generates the network artifacts in server.js from the same inventory used by the trip planner.

## Try the demo

1. The first visit runs a rule-based search across three origins. The cheapest hotel requires a phone number. The planner declines that offer, selects an email alternative and displays a combined INR 16,900. No personal values are stored in the catalog.
2. Review the itinerary and destination. Select **Simulate lost confirmation** and approve the simulated booking. The server records it and closes the connection. Refresh the page and use **Check reservation status**. The lookup is a GET. A pending booking cannot be resubmitted from this workspace.
3. Export a receipt. Start a new pact with a budget of INR 10,000 or deny email. Try revoking access. Revocation prevents future workspace actions and does not undo a submitted reservation.
4. Open Playground for isolated tests. Developers links to the browser module, manifest and graph.

The builder parses a small set of English phrases for INR limits, email denial and duration. Check the editable fields before submitting. The route, weekend and party size are fixed demo data. All reservations are simulated. Local history is held in browser localStorage. The Node server stores only demo references, item titles and outcomes in reservations.ndjson. Use TEST_MEMORY=1 for disposable runs. Use one browser tab for the demo. The mock service has no accounts or distributed locking.

## Run the model-backed network

Select **AI assistant**, expand AI model settings and configure a compatible provider with your own test key. The default router is OpenRouter with openrouter/free for all four networks. Free capacity and model availability vary. Select a dedicated OpenRouter key in a fresh browser profile. Remove any previous provider override first. Ask “Compare the three Goa services under my current pact.” Approve the individual peer requests you want. Provider use can incur charges. Only use synthetic inputs. Messages and tool results can leave the browser for the configured provider. Do not paste secrets into chat. Use an isolated browser profile for demonstrations and clear site data afterward.

Cognizant's browser runtime loads the coordinator and links the three peer definitions by URL. Imported agents run in the caller browser. Each has a small demo inventory in its public instructions. The read_pact site action supplies the current policy summary and selections. The model is advisory and cannot dispatch bookings. The main workspace separately runs deterministic catalog comparisons and approves a single aggregate reservation. Chat text does not rewrite the itinerary. The phone scenario is a mandatory-field requirement on an offer, with no real phone number transmitted. The SDK enforces only operations routed through it. It cannot govern arbitrary websites, browser users who change code, or text typed directly into chat.

## SDK

Import evaluate from public/core.js. Supply a validated agreement with origins (exact origin strings), expires (UTC epoch milliseconds), limit and spent (integer INR), email (boolean), pending and revoked. Pass a request with origin, action (search or book), fields (array of field names) and amount. Only allow permits immediate execution. Confirm requires review of the exact immutable operation and fresh validation before dispatch. Treat every other result as denial. Use a trusted backend to enforce authorization and totals before using this pattern for real transactions.

## Tests

Run `node --test policy.test.js`. For the two optional Chrome tests install the test driver locally with `npm install --no-save playwright-core` and install Google Chrome. Run `node browser-smoke.mjs` and `node delegation-smoke.mjs`. These use ports 4510–4513 and 4710–4713. The second intercepts the model transport with scripted streaming responses and checks the three peer prompts and returned results. No vendor key is needed.

Official checker from https://github.com/cognizant-ai-labs/agentic-web (tested snapshot c1083748806d7c1d84fea06e85142630c39f73cb). With the server running, from the official repo run:

    node conformance/check_site.mjs http://127.0.0.1:4310/ --local-site

Repeat against the public coordinator URL without --local-site before submission. A real model check requires the checker’s own provider credentials.

## Publishing a sandbox

Deploy four Node processes behind HTTPS. Set SITE on each to coordinator, stay, transit or explore respectively. Set ORIGINS on all four to the same comma-separated list of four HTTPS origins in that order without trailing slashes. Set HOST to 0.0.0.0 and PORT to the internal service port. Use a writable persistent directory and a single coordinator instance for the journal. Preserve CORS on the public artifacts. Never publish the working folder as a static file server. The Node app serves only public assets and specified endpoints. Restrict traffic, rate-limit and cap storage at the hosting layer before exposing the demo. Never attach real booking or payment services to this unauthenticated demo endpoint.

## Credits

Original application code is under the MIT license. Cognizant AI Lab agentic-web supplies public/runtime and assistant.css under Apache 2.0. See REFERENCE-LICENSE and the runtime's own README and license. Lucide and Manrope are bundled locally with separate notices in LUCIDE-LICENSE and FONT-LICENSE.



## Compare privacy before booking

Open **Compare privacy** on a fresh itinerary. Switch the consent language to English, Hindi, Kannada, Tamil, Spanish or French. The comparison, key consent statements and decision buttons are localized. Technical details, agent logs, the builder and the rest of the workspace remain in English.

The same three peer catalogs produce two plans. Casa Mar asks for email approval (₹16,900 total). Miramar Inn needs no contact details (₹18,000 total). Palm Cove is excluded from both because it requests a phone number. Choose **Block email & search again** to remove permission and fetch fresh offers. Approval remains separate. Try a ₹17,000 budget to see the second plan exceed the cap by ₹1,000. An existing denial cannot be relaxed from the comparison.

Developers can import comparePrivacy(pact, catalogs, now) from public/core.js. Supply validated independent catalogs in the same order as the approved origins. The function compares fixed-price baskets locally, without a model, new requests or writes. A confirm result still requires review. This demo assumes additive prices and independent offers, with no bundle discounts.
