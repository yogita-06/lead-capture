"use client";

import * as React from "react";
import Link from "next/link";
import { Bot, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface Message {
  id: string;
  role: string;
  content: string;
  references: Array<{ type: string; id: string; label: string }>;
}

interface Conversation {
  id: string;
  title: string;
}

const SUGGESTED_PROMPTS = [
  "Which leads need follow-up today?",
  "Which leads have the highest qualification scores?",
  "What is my current pipeline value?",
  "Which lead sources generate qualified leads?",
];

export default function AssistantPage() {
  const { toast } = useToast();
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [question, setQuestion] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(async (convId?: string) => {
    const qs = convId ? `?conversationId=${convId}` : "";
    const res = await fetch(`/api/assistant${qs}`);
    const json = await res.json();
    if (json.ok) {
      setConversations(json.data.conversations);
      setActiveId(json.data.activeConversationId);
      setMessages(json.data.messages);
    }
  }, []);

  React.useEffect(() => {
    fetch("/api/assistant")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) {
          setConversations(json.data.conversations);
          setActiveId(json.data.activeConversationId);
          setMessages(json.data.messages);
        }
      });
  }, []);

  async function askQuestion(text: string) {
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId ?? undefined, question: text }),
      });
      const json = await res.json();
      if (res.ok) {
        setQuestion("");
        load(json.data.conversationId);
      }
    } finally {
      setSending(false);
    }
  }

  async function deleteConversation(id: string) {
    await fetch(`/api/assistant?conversationId=${id}`, { method: "DELETE" });
    toast({ title: "Conversation deleted" });
    setActiveId(null);
    setMessages([]);
    load();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <Card className="lg:col-span-1">
        <CardHeader
          title="Conversations"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setActiveId(null);
                setMessages([]);
              }}
            >
              New
            </Button>
          }
        />
        <CardContent className="space-y-2 p-3">
          {conversations.length === 0 ? (
            <p className="text-xs text-muted p-2">No saved chats yet.</p>
          ) : (
            conversations.map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs ${
                  activeId === c.id ? "bg-primary/10 text-primary font-medium" : "hover:bg-elevated"
                }`}
              >
                <button
                  type="button"
                  onClick={() => load(c.id)}
                  className="truncate text-left flex-1 cursor-pointer"
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteConversation(c.id)}
                  aria-label="Delete conversation"
                  className="text-muted hover:text-danger cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3 flex flex-col min-h-[520px]">
        <CardHeader
          title="AI Sales Assistant"
          description="Read-only organization-scoped queries backed by verified PostgreSQL analytics."
        />
        <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div className="space-y-4 overflow-y-auto max-h-[400px]">
            {messages.length === 0 ? (
              <div className="space-y-4 py-6">
                <div className="flex items-center gap-2 text-sm text-muted">
                  <Bot className="h-5 w-5 text-primary" />
                  <span>Ask about your pipeline, overdue follow-ups, or top leads:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <Button key={p} variant="outline" size="sm" onClick={() => askQuestion(p)}>
                      {p}
                    </Button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3.5 text-sm ${
                    m.role === "user"
                      ? "ml-auto max-w-xl bg-primary text-white"
                      : "mr-auto max-w-2xl border border-border bg-background text-foreground"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {m.references && m.references.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/50 pt-2">
                      {m.references.map((ref) => (
                        <Link
                          key={ref.id}
                          href={`/app/leads/${ref.id}`}
                          className="rounded-md bg-elevated px-2 py-1 text-xs font-medium text-primary hover:underline"
                        >
                          {ref.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(question);
            }}
            className="flex gap-2 border-t border-border pt-4"
          >
            <Input
              placeholder="Ask a question about your leads or pipeline..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={sending}
            />
            <Button type="submit" disabled={sending}>
              <Send className="h-4 w-4" />
              {sending ? "Thinking..." : "Ask"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
