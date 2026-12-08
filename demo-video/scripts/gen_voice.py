"""Generate one narration WAV per scene with Kokoro-82M, using the same engine the
mcp-kokoro-tts MCP server wraps (that server did not connect in this session, so the engine is
called directly). Run with:
  uvx --python 3.12 --from mcp-kokoro-tts python scripts/gen_voice.py [scene ids...]
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from mcp_kokoro_tts.lib import (
    SAMPLE_RATE,
    SpeechEngine,
    ensure_provisioned,
    package_voices_dir,
    resolve_voice_path,
)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
cfg = json.loads((ROOT / "script.json").read_text(encoding="utf8"))
only = set(sys.argv[1:])
out_dir = ROOT / "public" / "audio"
out_dir.mkdir(parents=True, exist_ok=True)

paths = ensure_provisioned(log=lambda m: print("  [kokoro]", m, file=sys.stderr))
engine = SpeechEngine(paths)
voice_path = resolve_voice_path(cfg["voice"], model_dir=paths.model_dir, package_voices=package_voices_dir())
print("voice:", voice_path.stem, "| speed:", cfg["speed"])

durations_file = out_dir / "durations.json"
timings_file = out_dir / "timings.json"
durations = json.loads(durations_file.read_text()) if durations_file.exists() else {}
timings = json.loads(timings_file.read_text()) if timings_file.exists() else {}

PAUSE_S = 0.34
pause = np.zeros(int(SAMPLE_RATE * PAUSE_S), dtype=np.float32)
for scene in cfg["scenes"]:
    if only and scene["id"] not in only:
        continue
    chunks, marks, t = [], [], 0.0
    for line in scene["lines"]:
        wav = engine.synthesize(line, voice_path=voice_path, speed=cfg["speed"], output_dir=out_dir / "_tmp")
        audio, sr = sf.read(wav, dtype="float32")
        assert sr == SAMPLE_RATE
        marks.append({"start": round(t, 3), "end": round(t + len(audio) / SAMPLE_RATE, 3)})
        t += len(audio) / SAMPLE_RATE + PAUSE_S
        chunks.extend([audio, pause])
        Path(wav).unlink()
    merged = np.concatenate(chunks[:-1])
    sf.write(out_dir / f"{scene['id']}.wav", merged, SAMPLE_RATE)
    durations[scene["id"]] = round(len(merged) / SAMPLE_RATE, 3)
    timings[scene["id"]] = {"total": durations[scene["id"]], "lines": marks}
    print(f"{scene['id']:<12} {durations[scene['id']]:>6.2f}s  lines={[(m['start'], m['end']) for m in marks]}")

durations_file.write_text(json.dumps(durations, indent=2))
timings_file.write_text(json.dumps(timings, indent=2))
print("total narration:", round(sum(durations.values()), 1), "s")
