import { storyboardSchema, type Storyboard } from "./storyboard";

const SYSTEM = `You are a 3D animation director. Convert the screenplay into JSON only.
Use set_id office_breakroom, fps 24, resolution [1920,1080].
Cast at most two characters:
- char_alice, rig stylized_female_01, voice en_US-amy-medium, marker MARKER_A
- char_bob, rig stylized_male_01, voice en_US-ryan-medium, marker MARKER_B
Camera presets: WIDE_ESTABLISHING, CLOSEUP_A, CLOSEUP_B, OVER_SHOULDER_A.
Animation clips: idle_neutral, idle_sip_coffee, talk_gesture_01, point_accuse, walk_forward.
Emotions: neutral, happy, angry, surprised, annoyed.
Each spoken line is its own shot. Keep dialogue under 240 characters.`;

type Line = { speaker: "alice" | "bob"; text: string };

function parseScreenplay(screenplay: string): Line[] {
  const lines: Line[] = [];
  for (const raw of screenplay.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^(alice|bob|a|b)\s*[:\-]\s*(.+)$/i);
    if (match) {
      const who = match[1].toLowerCase();
      lines.push({
        speaker: who === "bob" || who === "b" ? "bob" : "alice",
        text: match[2].trim(),
      });
      continue;
    }
    lines.push({
      speaker: lines.length % 2 === 0 ? "alice" : "bob",
      text: line,
    });
  }
  if (lines.length === 0) {
    lines.push({ speaker: "alice", text: screenplay.trim().slice(0, 240) });
  }
  return lines.slice(0, 8);
}

export function directLocally(screenplay: string, title: string): Storyboard {
  const lines = parseScreenplay(screenplay);
  const board: Storyboard = {
    title,
    set_id: "office_breakroom",
    fps: 24,
    resolution: [1920, 1080],
    cast: [
      {
        character_id: "char_alice",
        rig_asset: "stylized_female_01",
        voice_id: "en_US-amy-medium",
        spawn_marker: "MARKER_A",
      },
      {
        character_id: "char_bob",
        rig_asset: "stylized_male_01",
        voice_id: "en_US-ryan-medium",
        spawn_marker: "MARKER_B",
      },
    ],
    shots: lines.map((line, index) => {
      const speaker = line.speaker === "alice" ? "char_alice" : "char_bob";
      const other = speaker === "char_alice" ? "char_bob" : "char_alice";
      const close = line.speaker === "alice" ? "CLOSEUP_A" : "CLOSEUP_B";
      return {
        shot_id: index + 1,
        camera_preset: index === 0 ? "WIDE_ESTABLISHING" : close,
        focus_character: speaker,
        actions: [
          {
            character_id: speaker,
            animation_clip: index === 0 ? "talk_gesture_01" : "idle_neutral",
            emotion: "neutral",
            look_at: other,
          },
          {
            character_id: other,
            animation_clip: "idle_neutral",
            emotion: "neutral",
            look_at: speaker,
          },
        ],
        dialogue: {
          speaker_id: speaker,
          text: line.text.slice(0, 240),
          pause_after_sec: 0.25,
        },
      };
    }),
  };
  return storyboardSchema.parse(board);
}

async function directWithAnthropic(screenplay: string, title: string): Promise<Storyboard> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",
      max_tokens: 2000,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Title: ${title}\n\nScreenplay:\n${screenplay}`,
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`Anthropic director failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = payload.content?.find((part) => part.type === "text")?.text ?? "";
  const jsonText = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return storyboardSchema.parse(JSON.parse(jsonText));
}

async function directWithGemini(screenplay: string, title: string): Promise<Storyboard> {
  const key = process.env.GEMINI_API_KEY ?? "";
  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: `Title: ${title}\n\n${screenplay}` }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Gemini director failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return storyboardSchema.parse(JSON.parse(text));
}

export async function directScreenplay(screenplay: string, title: string): Promise<Storyboard> {
  if (process.env.ANTHROPIC_API_KEY) {
    return directWithAnthropic(screenplay, title);
  }
  if (process.env.GEMINI_API_KEY) {
    return directWithGemini(screenplay, title);
  }
  return directLocally(screenplay, title);
}
