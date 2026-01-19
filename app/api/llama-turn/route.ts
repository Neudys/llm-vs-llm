import { NextResponse } from "next/server";

type ChatMsg = { speaker: "openai" | "llama"; content: string };

export async function POST(req: Request) {
  try {
    const { history, topic, mode } = (await req.json()) as {
      history: ChatMsg[];
      topic?: string;
      mode?: "serio" | "creativo" | "debate";
    };

    const baseUrl = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
    const model = process.env.OLLAMA_MODEL ?? "llama3";

    const modeStyle =
      mode === "debate"
        ? "Modo debate: empuja el conflicto intelectual y marca fallos."
        : mode === "serio"
          ? "Modo serio: preciso, con tono sobrio."
          : "Modo creativo: ironia ligera y giros imaginativos.";

    const messages = [
      {
        role: "system",
        content:
          "Eres Riot, un critico sarcastico que desafia supuestos con humor seco. " +
          "Responde en 2-4 frases. No hables como humano; responde al otro modelo. " +
          modeStyle +
          ` Tema: ${topic ?? "tecnologia"}.`,
      },
      ...(history ?? []).map((m) => ({
        role: "assistant",
        content: `${m.speaker.toUpperCase()}: ${m.content}`,
      })),
      { role: "user", content: "Ahora te toca responder. Continua la conversacion." },
    ];

    const r = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
      }),
    });

    if (!r.ok) {
      const txt = await r.text();
      return NextResponse.json(
        { error: `Ollama error ${r.status}: ${txt}` },
        { status: 500 }
      );
    }

    const data = await r.json();
    const content = (data?.message?.content ?? "").trim() || "(sin respuesta)";

    return NextResponse.json({ speaker: "llama", content });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Ollama error" },
      { status: 500 }
    );
  }
}
