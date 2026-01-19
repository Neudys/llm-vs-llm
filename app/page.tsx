"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Download,
  MessageSquareMore,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

type Speaker = "openai" | "llama";
type Mode = "serio" | "creativo" | "debate";
type ChatMsg = { speaker: Speaker; content: string };

const MAX_TURNS_PER_SPEAKER = 5;
const TOTAL_TURNS = MAX_TURNS_PER_SPEAKER * 2;

const MODE_LABELS: Record<Mode, string> = {
  serio: "Serio",
  creativo: "Creativo",
  debate: "Debate",
};

const PERSONALITIES: Record<Speaker, { label: string; style: string }> = {
  openai: { label: "Mentor calm", style: "Clave limpia" },
  llama: { label: "Critic sharp", style: "Ataque con humor" },
};

export default function Home() {
  const [topic, setTopic] = useState(
    "Arquitectura de ciudades flotantes y sus dilemas humanos"
  );
  const [mode, setMode] = useState<Mode>("creativo");
  const [history, setHistory] = useState<ChatMsg[]>([]);
  const [turn, setTurn] = useState<Speaker>("openai");
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const historyRef = useRef<ChatMsg[]>([]);
  const turnRef = useRef<Speaker>("openai");
  const cancelRef = useRef(false);
  const inFlightRef = useRef(false);
  const sessionRef = useRef(0);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    turnRef.current = turn;
  }, [turn]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history, loading]);

  const openAiCount = useMemo(
    () => history.filter((m) => m.speaker === "openai").length,
    [history]
  );
  const llamaCount = useMemo(
    () => history.filter((m) => m.speaker === "llama").length,
    [history]
  );

  const isFinished = history.length >= TOTAL_TURNS;

  const title = useMemo(
    () => `LLM Arena: ${MODE_LABELS[mode]} ${history.length}/${TOTAL_TURNS}`,
    [mode, history.length]
  );

  async function nextTurn() {
    if (inFlightRef.current || isFinished) {
      return false;
    }

    const currentHistory = historyRef.current;
    const currentTurn = turnRef.current;

    if (currentHistory.length >= TOTAL_TURNS) {
      return false;
    }

    const openCount = currentHistory.filter(
      (m) => m.speaker === "openai"
    ).length;
    const llamaCountLocal = currentHistory.filter(
      (m) => m.speaker === "llama"
    ).length;

    if (
      (currentTurn === "openai" && openCount >= MAX_TURNS_PER_SPEAKER) ||
      (currentTurn === "llama" && llamaCountLocal >= MAX_TURNS_PER_SPEAKER)
    ) {
      return false;
    }

    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    const sessionId = sessionRef.current;

    try {
      const endpoint =
        currentTurn === "openai" ? "/api/openai-turn" : "/api/llama-turn";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: currentHistory,
          topic,
          mode,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || `HTTP ${res.status}`);
      }

      const msg = (await res.json()) as ChatMsg;
      if (sessionRef.current !== sessionId) {
        return false;
      }
      const updatedHistory = [...currentHistory, msg];
      const nextSpeaker = currentTurn === "openai" ? "llama" : "openai";
      historyRef.current = updatedHistory;
      turnRef.current = nextSpeaker;
      setHistory(updatedHistory);
      setTurn(nextSpeaker);
      return true;
    } catch (err: any) {
      setError(err?.message ?? "Unexpected error");
      return false;
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function startConversation() {
    if (running || isFinished) {
      return;
    }

    cancelRef.current = false;
    setRunning(true);
    setError(null);

    while (!cancelRef.current && historyRef.current.length < TOTAL_TURNS) {
      const advanced = await nextTurn();
      if (!advanced) {
        break;
      }
    }

    setRunning(false);
  }

  function resetConversation() {
    cancelRef.current = true;
    sessionRef.current += 1;
    setRunning(false);
    setLoading(false);
    setHistory([]);
    setTurn("openai");
    historyRef.current = [];
    turnRef.current = "openai";
    setError(null);
  }

  const canEditTopic = history.length === 0 && !running && !loading;
  const canStart = !running && !loading && !isFinished;

  function formatTranscript() {
    return history
      .map((m, index) => {
        const label = m.speaker === "openai" ? "OpenAI" : "Llama";
        return `${index + 1}. ${label}: ${m.content}`;
      })
      .join("\n\n");
  }

  async function copyTranscript() {
    if (!history.length) return;
    try {
      await navigator.clipboard.writeText(formatTranscript());
      setExportNote("Copied");
      setTimeout(() => setExportNote(null), 2000);
    } catch (err) {
      setExportNote("Copy failed");
      setTimeout(() => setExportNote(null), 2000);
    }
  }

  function downloadTranscript() {
    if (!history.length) return;
    const blob = new Blob([formatTranscript()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "llm-arena-conversation.txt";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,rgba(94,234,212,0.25),rgba(15,23,42,0.05))]">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(15,23,42,0.08),transparent_55%),linear-gradient(200deg,rgba(14,116,144,0.12),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-70 [background-image:radial-gradient(rgba(15,23,42,0.15)_1px,transparent_1px)] [background-size:24px_24px]" />

      <main className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Badge className="uppercase tracking-[0.2em]" variant="secondary">
              LLM vs LLM
            </Badge>
            <Badge variant="soft">{MODE_LABELS[mode]}</Badge>
            {isFinished ? (
              <Badge variant="outline">Conversation finished</Badge>
            ) : (
              <Badge variant="outline">Turn {history.length + 1}</Badge>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-4xl font-semibold leading-tight text-foreground md:text-5xl">
              {title}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Two distinct personalities alternate to explore a prompt. Start
              the arena and let them trade insight, critique, and style.
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="flex h-full flex-col">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <MessageSquareMore className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle>Conversation feed</CardTitle>
                    <CardDescription>
                      WhatsApp-style alignment with clear identity
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={copyTranscript}
                    disabled={!history.length}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={downloadTranscript}
                    disabled={!history.length}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {exportNote ? (
                <Badge className="w-fit" variant="soft">
                  {exportNote}
                </Badge>
              ) : null}
            </CardHeader>
            <CardContent className="flex h-[480px] flex-col gap-4 overflow-y-auto pt-2">
              {history.length === 0 && !loading ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground">
                  <Sparkles className="h-6 w-6 text-primary" />
                  <span>Waiting for the opening move.</span>
                </div>
              ) : null}

              {history.map((msg, index) => {
                const isOpenAi = msg.speaker === "openai";
                return (
                  <div
                    key={`${msg.speaker}-${index}`}
                    className={cn(
                      "flex w-full",
                      isOpenAi ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] rounded-3xl px-4 py-3 shadow-sm",
                        isOpenAi
                          ? "bg-primary text-primary-foreground"
                          : "bg-card/80 text-foreground border border-border/60"
                      )}
                    >
                      <div className="mb-2 flex items-center gap-2 text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground/80">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback>
                            {isOpenAi ? "OA" : "LL"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{isOpenAi ? "OpenAI" : "Llama"}</span>
                        <Badge variant={isOpenAi ? "secondary" : "soft"}>
                          {PERSONALITIES[msg.speaker].label}
                        </Badge>
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">
                        {msg.content}
                      </p>
                    </div>
                  </div>
                );
              })}

              {loading ? (
                <div
                  className={cn(
                    "flex w-full",
                    turn === "openai" ? "justify-end" : "justify-start"
                  )}
                >
                  <div className="max-w-[70%] rounded-3xl border border-dashed border-border/70 bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                    {turn === "openai" ? "OpenAI" : "Llama"} esta respondiendo...
                  </div>
                </div>
              ) : null}
              {error ? (
                <div
                  className={cn(
                    "flex w-full",
                    turn === "openai" ? "justify-end" : "justify-start"
                  )}
                >
                  <div className="max-w-[70%] rounded-3xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    Hubo un error al generar la respuesta.
                    <div className="mt-2 text-xs text-destructive/80">
                      {error}
                    </div>
                  </div>
                </div>
              ) : null}
              <div ref={bottomRef} />
            </CardContent>
          </Card>

          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Launch controls</CardTitle>
                <CardDescription>
                  Lock the theme, pick a mode, then start the duel.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Topic seed
                  </span>
                  <Input
                    value={topic}
                    onChange={(event) => setTopic(event.target.value)}
                    disabled={!canEditTopic}
                    placeholder="Theme to explore"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Mode selector
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(MODE_LABELS) as Mode[]).map((item) => (
                      <Button
                        key={item}
                        type="button"
                        variant={mode === item ? "default" : "outline"}
                        size="sm"
                        onClick={() => setMode(item)}
                        disabled={!canEditTopic}
                      >
                        {MODE_LABELS[item]}
                      </Button>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="flex flex-wrap gap-3">
                  <Button
                    className="flex-1"
                    variant="shine"
                    size="lg"
                    onClick={startConversation}
                    disabled={!canStart}
                  >
                    <Play className="h-4 w-4" /> Start conversation
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={resetConversation}
                    disabled={!history.length && !running && !loading}
                  >
                    <RotateCcw className="h-4 w-4" /> Reset
                  </Button>
                </div>

                {isFinished ? (
                  <Badge className="w-fit" variant="soft">
                    Conversation finished
                  </Badge>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Turn counters</CardTitle>
                <CardDescription>
                  Each model speaks five times.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    <span>OpenAI</span>
                    <span>
                      {openAiCount}/{MAX_TURNS_PER_SPEAKER}
                    </span>
                  </div>
                  <Progress
                    value={(openAiCount / MAX_TURNS_PER_SPEAKER) * 100}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    <span>Llama</span>
                    <span>
                      {llamaCount}/{MAX_TURNS_PER_SPEAKER}
                    </span>
                  </div>
                  <Progress
                    value={(llamaCount / MAX_TURNS_PER_SPEAKER) * 100}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Personalities</CardTitle>
                <CardDescription>
                  Built-in roles keep the exchange distinct.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                {(Object.keys(PERSONALITIES) as Speaker[]).map((speaker) => (
                  <div
                    key={speaker}
                    className="rounded-2xl border border-border/60 bg-background/60 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback>
                            {speaker === "openai" ? "OA" : "LL"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold">
                            {speaker === "openai" ? "OpenAI" : "Llama"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {PERSONALITIES[speaker].label}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline">
                        {PERSONALITIES[speaker].style}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
