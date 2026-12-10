import { CommerceIntegrationsHub } from "../src/commerceConnectors.js";
import { MarketSphereMcpServer } from "../src/mcpServer.js";

describe("Assessment 08: Commerce Third-Party Integrations & MCP Tool Calling", () => {
  test("1. Main success path: MCP discovers tools, executes payment & shipping tools, and deduplicates signed webhooks", async () => {
    const hub = new CommerceIntegrationsHub();
    const mcp = new MarketSphereMcpServer(hub);

    const listRes = await mcp.handleJsonRpc(
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { role: "admin", actorId: "ADM-01" }
    );
    expect(listRes.result.tools).toHaveLength(3);

    const payRes = await mcp.handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "create_payment_intent",
          arguments: { idempotencyKey: "PAY-IDEMP-01", orderId: "ORD-501", amount: 149.99 }
        }
      },
      { role: "customer", actorId: "USR-01" }
    );
    expect(payRes.result.content[0].data.status).toBe("AUTHORIZED");

    const shipRes = await mcp.handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "create_shipment_label",
          arguments: { orderId: "ORD-501", postalCode: "411045" }
        }
      },
      { role: "seller", actorId: "SEL-01" }
    );
    expect(shipRes.result.content[0].data.trackingNumber).toMatch(/^TRK-BLU-/);

    const rawBody = JSON.stringify({ eventId: "EVT-9001", type: "payment.captured", orderId: "ORD-501" });
    const sig = hub.signWebhookPayload(rawBody);

    const firstHook = hub.handleSignedWebhook({ rawBody, signature: sig });
    expect(firstHook.accepted).toBe(true);
    expect(firstHook.duplicateIgnored).toBe(false);

    const duplicateHook = hub.handleSignedWebhook({ rawBody, signature: sig });
    expect(duplicateHook.duplicateIgnored).toBe(true);
  });

  test("2. Invalid input handling: rejects malformed MCP tool arguments without executing connectors", async () => {
    const hub = new CommerceIntegrationsHub();
    const mcp = new MarketSphereMcpServer(hub);

    const badCall = await mcp.handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: {
          name: "create_shipment_label",
          arguments: { orderId: "ORD-502", postalCode: "INVALID" }
        }
      },
      { role: "seller", actorId: "SEL-01" }
    );
    expect(badCall.error.code).toBe(-32602);
    expect(badCall.error.message).toMatch(/Invalid tool arguments/i);
  });

  test("3. Authorization boundary: rejects forged webhook signatures and blocks customer from seller shipping tools", async () => {
    const hub = new CommerceIntegrationsHub();
    const mcp = new MarketSphereMcpServer(hub);

    const rawBody = JSON.stringify({ eventId: "EVT-FAKE", type: "payment.captured" });
    expect(() => hub.handleSignedWebhook({ rawBody, signature: "forged-sig" })).toThrow(
      /Invalid webhook HMAC signature/i
    );

    const unauthorizedTool = await mcp.handleJsonRpc(
      {
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "create_shipment_label",
          arguments: { orderId: "ORD-503", postalCode: "411001" }
        }
      },
      { role: "customer", actorId: "USR-02" }
    );
    expect(unauthorizedTool.error.code).toBe(-32003);
  });

  test("4. Failure path: retries payment gateway outage and routes order to deferred retry queue safely", async () => {
    const hub = new CommerceIntegrationsHub({ maxRetries: 2 });
    const res = await hub.createPaymentIntent({
      idempotencyKey: "OUTAGE-KEY-01",
      orderId: "ORD-504",
      amount: 89.5,
      simulateOutage: true
    });
    expect(res.status).toBe("DEFERRED_RETRY_QUEUE");
    expect(res.fallbackQueued).toBe(true);
    expect(res.attempts).toBe(3);
  });
});