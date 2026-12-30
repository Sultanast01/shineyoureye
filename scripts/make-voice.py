"""Record the app's spoken English lines with the Kokoro "af_heart" voice.

Why: the phone's built-in voice differs on every device and can sound robotic.
These recordings sound the same everywhere and are small (about 40 KB each).

Run it after you change any English text in src/content.js:
    pip install kokoro-onnx soundfile
    python scripts/make-voice.py --model path/to/kokoro-v1.0.onnx --voices path/to/voices-v1.0.bin

Model files: https://github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0).
Needs Node (to read the texts) and ffmpeg (to make small mp3 files).
Only lines whose text changed are recorded again.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile

import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'audio')
MANIFEST = os.path.join(OUT, 'manifest.json')
VOICE = 'af_heart'
SPEED = 0.95


def text_hash(text):
    # Same hash as tests/voice.test.js, so the test can spot a stale recording.
    return hashlib.sha1(text.encode('utf-8')).hexdigest()[:12]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--voices', required=True)
    ap.add_argument('--all', action='store_true', help='record every line again')
    args = ap.parse_args()

    lines = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts', 'voice-lines.js')], cwd=ROOT))
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    if os.path.exists(MANIFEST):
        with open(MANIFEST, encoding='utf-8') as f:
            manifest = json.load(f)

    kokoro = Kokoro(args.model, args.voices)
    done = 0
    for line_id, text in lines.items():
        h = text_hash(text)
        mp3 = os.path.join(OUT, f'{line_id}.mp3')
        if not args.all and manifest.get(line_id) == h and os.path.exists(mp3):
            continue
        samples, rate = kokoro.create(text, voice=VOICE, speed=SPEED, lang='en-us')
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
            wav = tmp.name
        sf.write(wav, samples, rate)
        # Mono 48 kbps mp3: clear speech, small download on mobile data.
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'loudnorm=I=-16',
                        '-ac', '1', '-b:a', '48k', mp3], check=True)
        os.remove(wav)
        manifest[line_id] = h
        done += 1
        print('recorded', line_id)

    # Forget recordings for lines that no longer exist.
    for old in [k for k in manifest if k not in lines]:
        manifest.pop(old)
        path = os.path.join(OUT, f'{old}.mp3')
        if os.path.exists(path):
            os.remove(path)
        print('removed', old)

    with open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2, sort_keys=True)
    print(f'{done} recorded, {len(lines)} lines in total')


if __name__ == '__main__':
    sys.exit(main())
