"""Records the lines of the story: client/src/assets/voices/es/<line>.mp3, and lines.json with what each one says.

  npx tsx tools/story-voices/lines.ts | python tools/story-voices/voices.py MODELS_FOLDER [line ...]

Without names it records the lines that are missing or whose text changed. Needs ffmpeg, `pip install piper-tts` and, in
MODELS_FOLDER, two voices of https://huggingface.co/rhasspy/piper-voices with their .onnx.json:
es_MX-ald-medium (Unlicense) and es_MX-claude-high (Apache 2.0).
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import wave

from piper_tts import PiperVoice, SynthesisConfig

OUT = pathlib.Path(__file__).parents[2] / "client/src/assets/voices/es"
RATE = 44_100
CLEAN = "highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=6:release=120"
RADIO = "highpass=f=320,lowpass=f=3300,acompressor=threshold=-22dB:ratio=5:attack=4:release=90,acrusher=bits=11:mix=0.25"
# The copies: the voice of the original through a bad signal.
ECHO = CLEAN + ",flanger=delay=4:depth=2:speed=0.4,aecho=0.8:0.6:38|71:0.35|0.2"
DEEP = CLEAN + ",chorus=0.6:0.8:45|60:0.4|0.3:0.25|0.4:2|1.3,aecho=0.8:0.7:90|180:0.3|0.18"
# `pitch`: above 1 sounds younger, below 1 deeper. `pace`: above 1 is slower.
CAST = {
    "narrator": {"model": "es_MX-claude-high", "pitch": 0.93, "pace": 1.05, "effects": CLEAN},
    "gael": {"model": "es_MX-ald-medium", "pitch": 1.17, "pace": 0.98, "effects": CLEAN},
    "gilbertito": {"model": "es_MX-claude-high", "pitch": 1.14, "pace": 0.98, "effects": CLEAN},
    "gael-echo": {"model": "es_MX-ald-medium", "pitch": 1.1, "pace": 1.12, "effects": ECHO},
    "gilbertito-echo": {"model": "es_MX-claude-high", "pitch": 1.07, "pace": 1.12, "effects": ECHO},
    "commander": {"model": "es_MX-ald-medium", "pitch": 0.86, "pace": 0.98, "effects": RADIO},
    "nebula": {"model": "es_MX-claude-high", "pitch": 0.74, "pace": 1.0, "effects": DEEP},
}
# English words, written as they are said.
SAID = {r"\bHeat\b": "jit", r"\bround\b": "raund", "NÉBULA": "Nébula"}
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"

models = pathlib.Path(sys.argv[1])
wanted = set(sys.argv[2:])
loaded: dict[str, PiperVoice] = {}
OUT.mkdir(parents=True, exist_ok=True)
index = OUT / "lines.json"
recorded: dict[str, str] = json.loads(index.read_text()) if index.exists() else {}
lines = json.load(sys.stdin)

for line in lines:
    target = OUT / f"{line['id']}.mp3"
    if line["id"] not in wanted and (wanted or (target.exists() and recorded.get(line["id"]) == line["text"])):
        continue
    who = CAST[line["who"]]
    voice = loaded.get(who["model"]) or loaded.setdefault(who["model"], PiperVoice.load(models / f"{who['model']}.onnx"))
    text = line["text"]
    for word, said in SAID.items():
        text = re.sub(word, said, text)
    with tempfile.NamedTemporaryFile(suffix=".wav") as raw:
        with wave.open(raw.name, "wb") as w:
            # Changing the pitch also changes the speed, so it is spoken that much slower or faster.
            voice.synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=who["pace"] * who["pitch"], noise_scale=0.5, noise_w_scale=0.333))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw.name, "-af",
                        f"asetrate={round(voice.config.sample_rate * who['pitch'])},aresample={RATE},{TRIM},{who['effects']},loudnorm=I=-17:TP=-2:LRA=7,aresample={RATE}",
                        "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", str(target)], check=True)
    recorded[line["id"]] = line["text"]
    print(line["id"], line["who"], text, flush=True)

# Lines that are no longer in the story.
ids = {line["id"] for line in lines}
for old in [i for i in recorded if i not in ids]:
    (OUT / f"{old}.mp3").unlink(missing_ok=True)
    del recorded[old]
index.write_text(json.dumps(dict(sorted(recorded.items())), ensure_ascii=False, indent=1) + "\n")
