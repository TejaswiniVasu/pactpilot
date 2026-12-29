export function registerActions(actions) {
  actions.register({
    name: "read_pact",
    description:
      "Read active Goa budget, restrictions and workspace status without profile data.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => ({ ok: true, ...window.pactSummary() }),
  });
}
