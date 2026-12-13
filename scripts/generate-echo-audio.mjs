import "dotenv/config";
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const voiceId = "dVvEFB74vOggPTM3SGlY";

const quips = [
  ["lobby-1", "Tož kurva ty pičo, vyber si cypa a jdem do piči, nestůj tu jak hovno."],
  ["lobby-2", "No tak ty vole, šak se neposer a ber tu pušku do piči."],
  ["lobby-3", "Sedíš tu jak na šichtě ty cype. Do piči už, jdem."],
  ["start-1", "Jedem do piči kurva. Ať to má šťávu ty cypi."],
  ["start-2", "No tak hop do piči. Šak už to jede ty vole."],
  ["kill-1", "No a je v piči. Typičo, další cyp dole."],
  ["kill-2", "Kurva dobrý pičo. Další čůrák dole."],
  ["kill-3", "Šak to bylo čistý do piči, ty vole."],
  ["downed-1", "Kurva ležím v piči. Oživ mě ty cype, šak tu nekňučím pro srandu."],
  ["death-1", "Do piči kurva. Zas mě sundali jak cypa."],
  ["win-1", "No a máme to do piči kurva. Typičo naše, cypi jsou v haji."],
  ["lose-1", "Do piči, vypadli sme jak cypi. Šak příště ty vole."],
  ["zone-1", "Zóna jde do piči kurva. Utíkej ty cype."],
  ["pickup-1", "Hele loot do piči. Šak to čórnu ty vole."],
];

async function save(stream, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(stream), createWriteStream(file));
  console.log("wrote", path.relative(root, file));
}

const client = new ElevenLabsClient();

for (const [name, text] of quips) {
  const audio = await client.textToSpeech.convert(voiceId, {
    text,
    modelId: "eleven_v4",
    languageCode: "cs",
    voiceSettings: {
      stability: 0.38,
      similarityBoost: 0.75,
      style: 0.4,
      speed: 1.02,
      useSpeakerBoost: true,
    },
  });
  await save(audio, path.join(root, "public/voice", `${name}.mp3`));
}

const music = await client.music.compose({
  prompt:
    "Instrumental dark tactical battle-royale lobby theme. Slow industrial pulse, distant storm rumble, analog synths, muted guitar, rainy mill-town night. No vocals, loopable, grimy, 90 BPM.",
  musicLengthMs: 45000,
  modelId: "music_v2_5",
  forceInstrumental: true,
});
await save(music, path.join(root, "public/music/lobby.mp3"));

const hum = await client.textToSoundEffects.convert({
  text: "Seamless looping industrial mill ambience, distant rain on metal roofs, low electrical hum, far thunder, sparse dripping, dark warehouse night",
  durationSeconds: 12,
  promptInfluence: 0.55,
  loop: true,
  modelId: "eleven_text_to_sound_v3",
});
await save(hum, path.join(root, "public/sfx/lobby-hum.mp3"));
