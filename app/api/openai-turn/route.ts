import OpenAI from "openai";
import { NextResponse } from "next/server";

type ChatMsg = { speaker: "openai" | "llama"; content: string };

export async function POST(req: Request) {
  try {
    const { history, topic, mode } = (await req.json()) as {
      history: ChatMsg[];
      topic?: string;
      mode?: "serio" | "creativo" | "debate";
    };

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const transcript =
      history?.length
        ? history
            .map((m) => `${m.speaker.toUpperCase()}: ${m.content}`)
            .join("\n")
        : "";

    const modeStyle =
      mode === "debate"
        ? "Modo debate: desafia supuestos, busca puntos debiles y contraargumenta."
        : mode === "serio"
          ? "Modo serio: tecnico, preciso, sin bromas."
          : "Modo creativo: imagina escenarios y usa metaforas visuales.";

    const resp = await client.responses.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "Eres Atlas, un mentor calmado que organiza ideas en pasos y usa analogias claras. " +
            "Evita sarcasmo. Responde en 2-4 frases. No hagas preguntas al usuario; habla al otro modelo. " +
            modeStyle,
        },
        {
          role: "user",
          content:
            transcript.length > 0
              ? `Conversacion hasta ahora:\n${transcript}\n\nAhora te toca hablar. Continua.`
              : `Inicia una conversacion con otro LLM sobre este tema: "${topic ?? "tecnologia"}".`,
        },
      ],
    });

    const text = resp.output_text?.trim() || "(sin respuesta)";

    return NextResponse.json({
      speaker: "openai",
      content: text,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "OpenAI error" },
      { status: 500 }
    );
  }
}
