import { z } from "zod";

export const storyboardSchema = z
  .object({
    title: z.string().min(1).max(120),
    set_id: z.literal("office_breakroom"),
    fps: z.number().int().min(12).max(30),
    resolution: z.tuple([z.literal(1920), z.literal(1080)]),
    cast: z
      .array(
        z.object({
          character_id: z.string().min(1),
          rig_asset: z.enum(["stylized_female_01", "stylized_male_01"]),
          voice_id: z.enum(["en_US-amy-medium", "en_US-ryan-medium"]),
          spawn_marker: z.enum(["MARKER_A", "MARKER_B", "MARKER_C"]),
        }),
      )
      .min(1)
      .max(3),
    shots: z
      .array(
        z.object({
          shot_id: z.number().int().min(1),
          camera_preset: z.enum([
            "WIDE_ESTABLISHING",
            "CLOSEUP_A",
            "CLOSEUP_B",
            "OVER_SHOULDER_A",
          ]),
          focus_character: z.string(),
          actions: z.array(
            z.object({
              character_id: z.string(),
              animation_clip: z.enum([
                "idle_neutral",
                "idle_sip_coffee",
                "talk_gesture_01",
                "point_accuse",
                "walk_forward",
              ]),
              emotion: z.enum(["neutral", "happy", "angry", "surprised", "annoyed"]),
              look_at: z.string().nullable().optional(),
            }),
          ),
          dialogue: z
            .object({
              speaker_id: z.string(),
              text: z.string().min(1).max(500),
              pause_after_sec: z.number().min(0).max(3),
            })
            .nullable()
            .optional(),
          duration_sec: z.number().min(0.4).max(12).nullable().optional(),
        }),
      )
      .min(1)
      .max(24),
  })
  .superRefine((board, ctx) => {
    const ids = new Set(board.cast.map((member) => member.character_id));
    if (ids.size !== board.cast.length) {
      ctx.addIssue({ code: "custom", message: "character_id values must be unique" });
    }
    for (const shot of board.shots) {
      if (!ids.has(shot.focus_character)) {
        ctx.addIssue({ code: "custom", message: `shot ${shot.shot_id} focus is not in the cast` });
      }
      if (!shot.dialogue && !shot.duration_sec) {
        ctx.addIssue({ code: "custom", message: `shot ${shot.shot_id} needs dialogue or duration` });
      }
    }
  });

export type Storyboard = z.infer<typeof storyboardSchema>;
