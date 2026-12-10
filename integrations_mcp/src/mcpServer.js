import { z } from "zod";

const TOOL_DEFINITIONS = {
  create_payment_intent: {
    description: "Authorize an idempotent payment intent for a validated marketplace order",
    allowedRoles: ["customer", "admin"],
    schema: z.object({
      idempotencyKey: z.string().min(6),
      orderId: z.string().min(3),
      amount: z.number().positive(),
      currency: z.string().length(3).default("USD"),
      simulateOutage: z.boolean().optional()
    })
  },
  create_shipment_label: {
    description: "Generate a carrier shipping label for a confirmed order",
    allowedRoles: ["seller", "admin"],
    schema: z.object({
      orderId: z.string().min(3),
      carrier: z.string().min(2).default("BlueDartExpress"),
      postalCode: z.string().regex(/^\d{6}$/)
    })
  },
  get_integration_audit_log: {
    description: "Read third-party integration audit events",
    allowedRoles: ["admin"],
    schema: z.object({})
  }
};

export class MarketSphereMcpServer {
  constructor(integrationsHub) {
    this.hub = integrationsHub;
    this.toolCallLog = [];
  }

  async handleJsonRpc(request, callerContext = { role: "customer", actorId: "USR-01" }) {
    if (!request || request.jsonrpc !== "2.0" || !request.method) {
      return {
        jsonrpc: "2.0",
        id: request?.id ?? null,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" }
      };
    }

    if (request.method === "tools/list") {
      const visibleTools = Object.entries(TOOL_DEFINITIONS)
        .filter(([, def]) => def.allowedRoles.includes(callerContext.role))
        .map(([name, def]) => ({
          name,
          description: def.description,
          allowedRoles: def.allowedRoles
        }));

      return {
        jsonrpc: "2.0",
        id: request.id,
        result: { tools: visibleTools }
      };
    }

    if (request.method === "tools/call") {
      const toolName = request.params?.name;
      const rawArgs = request.params?.arguments ?? {};
      const toolDef = TOOL_DEFINITIONS[toolName];

      if (!toolDef) {
        return {
          jsonrpc: "2.0",
          id: request.id,
          error: { code: -32601, message: `Unknown MCP tool: ${toolName}` }
        };
      }

      if (!toolDef.allowedRoles.includes(callerContext.role)) {
        this.toolCallLog.push({ toolName, actorId: callerContext.actorId, status: "DENIED_RBAC" });
        return {
          jsonrpc: "2.0",
          id: request.id,
          error: {
            code: -32003,
            message: `Forbidden: Role '${callerContext.role}' cannot invoke tool '${toolName}'`
          }
        };
      }

      const parsedArgs = toolDef.schema.safeParse(rawArgs);
      if (!parsedArgs.success) {
        return {
          jsonrpc: "2.0",
          id: request.id,
          error: {
            code: -32602,
            message: "Invalid tool arguments",
            data: parsedArgs.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
          }
        };
      }

      let output;
      if (toolName === "create_payment_intent") {
        output = await this.hub.createPaymentIntent(parsedArgs.data);
      } else if (toolName === "create_shipment_label") {
        output = this.hub.createShipmentLabel(parsedArgs.data);
      } else if (toolName === "get_integration_audit_log") {
        output = { entries: this.hub.auditLog };
      }

      this.toolCallLog.push({ toolName, actorId: callerContext.actorId, status: "SUCCESS" });
      return {
        jsonrpc: "2.0",
        id: request.id,
        result: {
          content: [{ type: "json", data: output }]
        }
      };
    }

    return {
      jsonrpc: "2.0",
      id: request.id,
      error: { code: -32601, message: `Unsupported MCP method: ${request.method}` }
    };
  }
}