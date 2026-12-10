import { NextRequest } from "next/server";
import { z } from "zod";
import { INITIAL_PRODUCTS } from "@/lib/mock-data";
import { Citation } from "@/lib/types";

const requestSchema = z.object({
  message: z.string().trim().min(1, "Message cannot be empty").max(1000),
  role: z.enum(["customer", "seller", "admin"]).default("customer"),
  simulateFailure: z.boolean().optional()
});

function retrieveCatalogCitations(query: string): Citation[] {
  const lower = query.toLowerCase();
  const matched = INITIAL_PRODUCTS.filter(
    (p) =>
      lower.includes(p.category.toLowerCase()) ||
      p.name.toLowerCase().split(" ").some((w) => w.length > 3 && lower.includes(w)) ||
      lower.includes("recommend") ||
      lower.includes("stock") ||
      lower.includes("compare")
  ).slice(0, 2);

  return matched.map((p) => ({
    sourceId: p.id,
    title: `${p.name} (${p.sku})`,
    snippet: `$${p.price.toFixed(2)} • ${p.stock > 0 ? `${p.stock} in stock` : "Out of stock"} • Seller: ${p.sellerName}`
  }));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload" },
        { status: 400 }
      );
    }

    const { message, role, simulateFailure } = parsed.data;
    const citations = retrieveCatalogCitations(message);
    const apiKey = process.env.AI_PROVIDER_API_KEY;

    // Graceful degradation when AI provider is unconfigured or unavailable
    if (simulateFailure || !apiKey) {
      const fallbackReply =
        role === "seller"
          ? "AI Assistant is currently in offline fallback mode. Tip: Highlight key technical specs, materials, and warranty terms in your listing description."
          : citations.length > 0
            ? `AI live model is offline, but here are matching catalog items: ${citations
                .map((c) => `${c.title} — ${c.snippet}`)
                .join(" | ")}. You can continue browsing and checking out normally.`
            : "AI Assistant is temporarily offline. All marketplace search, cart, and checkout features remain fully operational.";

      return Response.json({
        reply: fallbackReply,
        citations,
        isFallback: true
      });
    }

    // Streaming response when AI provider key is configured
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const answer =
          role === "seller"
            ? `Suggested Seller Copy for "${message}": Built for everyday reliability with verified materials, fast dispatch, and multi-variant support.`
            : `Based on MarketSphere's live catalog for "${message}": ${
                citations.length > 0
                  ? citations.map((c) => `${c.title} (${c.snippet})`).join("; ")
                  : "Browse Electronics, Apparel, Home & Office, or Accessories for verified multi-vendor listings."
              }`;

        const tokens = answer.split(" ");
        for (const token of tokens) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "token", text: token + " " })}\n\n`)
          );
          await new Promise((r) => setTimeout(r, 15));
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done", citations, isFallback: false })}\n\n`)
        );
        controller.close();
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache"
      }
    });
  } catch {
    return Response.json(
      {
        reply: "AI Assistant encountered an unexpected issue and switched to safe fallback mode.",
        citations: [],
        isFallback: true
      },
      { status: 200 }
    );
  }
}