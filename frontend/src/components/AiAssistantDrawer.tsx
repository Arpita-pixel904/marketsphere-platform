"use client";

import { useRef, useState } from "react";
import { X, Send, Square, ThumbsUp, ThumbsDown, AlertTriangle } from "lucide-react";
import { ChatMessage } from "@/lib/types";
import { useMarketplace } from "@/lib/store-context";

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AiAssistantDrawer({ isOpen, onClose }: AiAssistantDrawerProps) {
  const { role } = useMarketplace();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! Ask me to compare products, check stock availability, or draft seller listing copy."
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [simulateOutage, setSimulateOutage] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  if (!isOpen) return null;

  const handleStop = () => {
    abortRef.current?.abort();
    setIsLoading(false);
  };

  const handleFeedback = (id: string, vote: "up" | "down") => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, feedback: m.feedback === vote ? null : vote } : m))
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: trimmed };
    const assistantId = `a-${Date.now()}`;
    setMessages((prev) => [...prev, userMsg, { id: assistantId, role: "assistant", content: "" }]);
    setInput("");
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, role, simulateFailure: simulateOutage }),
        signal: controller.signal
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: data.reply || data.error || "Fallback response.",
                  citations: data.citations || [],
                  isFallback: Boolean(data.isFallback)
                }
              : m
          )
        );
      } else if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n").filter((line) => line.startsWith("data: "));
          for (const line of lines) {
            const payload = JSON.parse(line.replace("data: ", ""));
            if (payload.type === "token") {
              accumulated += payload.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
              );
            } else if (payload.type === "done") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, citations: payload.citations, isFallback: payload.isFallback }
                    : m
                )
              );
            }
          }
        }
      }
    } catch (err: unknown) {
      const aborted = err instanceof Error && err.name === "AbortError";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: aborted
                  ? "Generation stopped by user."
                  : "AI service unavailable. Storefront and checkout remain unaffected.",
                isFallback: true
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <aside
      aria-label="AI Assistant Drawer"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">MarketSphere AI Copilot</h2>
          <p className="text-xs text-slate-500">Active context: {role.toUpperCase()}</p>
        </div>
        <button
          type="button"
          aria-label="Close Assistant"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-xs text-slate-600">
        <span>Test Resilience:</span>
        <label className="flex items-center gap-1.5 font-medium">
          <input
            type="checkbox"
            checked={simulateOutage}
            onChange={(e) => setSimulateOutage(e.target.checked)}
          />
          Simulate AI Outage
        </label>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-xl p-3 text-sm ${
              msg.role === "user"
                ? "ml-8 bg-indigo-600 text-white"
                : "mr-4 border border-slate-200 bg-slate-50 text-slate-800"
            }`}
          >
            {msg.isFallback && (
              <div className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> Offline Fallback Mode
              </div>
            )}
            <p className="whitespace-pre-wrap">{msg.content || "Thinking..."}</p>

            {msg.citations && msg.citations.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-xs">
                <span className="font-semibold text-slate-600">Sources:</span>
                {msg.citations.map((c) => (
                  <div key={c.sourceId} className="rounded bg-white p-1.5 text-slate-600">
                    <strong>[{c.sourceId}]</strong> {c.title}: {c.snippet}
                  </div>
                ))}
              </div>
            )}

            {msg.role === "assistant" && msg.id !== "welcome" && (
              <div className="mt-2 flex items-center gap-2 text-slate-400">
                <button
                  type="button"
                  aria-label="Helpful"
                  onClick={() => handleFeedback(msg.id, "up")}
                  className={msg.feedback === "up" ? "text-emerald-600" : "hover:text-slate-600"}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Not helpful"
                  onClick={() => handleFeedback(msg.id, "down")}
                  className={msg.feedback === "down" ? "text-rose-600" : "hover:text-slate-600"}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about products, stock, or listings..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        {isLoading ? (
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
          >
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send message"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        )}
      </form>
    </aside>
  );
}