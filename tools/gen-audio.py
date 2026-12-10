#!/usr/bin/env python3
"""مولّد أصوات الجمل — أداة تطوير بس، مش جزء من التطبيق.

بيولّد ملف opus لكل جملة لكل صوت، وبيشتغل بالدفعات (resumable): بيعدّي على
اللي موجود بالفعل، وبيوقف لما الوقت يخلص.

الاستخدام:
  python3 tools/gen-audio.py --voice sara --seconds 100
  python3 tools/gen-audio.py --voice sara --limit 5      # تجربة سريعة

المتطلبات (مش جزء من التطبيق): pip install piper-tts kokoro-onnx + ffmpeg
ملفات الموديلات بتتحط في مجلد --models (افتراضي /downloads/voices).
"""
import argparse, json, os, subprocess, sys, time, wave

VOICES = {
    "sara": {"engine": "kokoro", "model": "af_heart", "name": "سارة"},
    "adam": {"engine": "kokoro", "model": "am_michael", "name": "آدم"},
    "layla": {"engine": "kokoro", "model": "af_bella", "name": "ليلى"},
    "omar": {"engine": "kokoro", "model": "am_fenrir", "name": "عمر"},
    "karim": {"engine": "piper", "model": "ryan-high.onnx", "name": "كريم"},
    "nour": {"engine": "piper", "model": "lessac-high.onnx", "name": "نور"},
}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def out_path(voice, item):
    return os.path.join(ROOT, "audio", voice, item["topic"], item["id"] + ".opus")


def encode(wav_path, opus_path, bitrate="32k"):
    os.makedirs(os.path.dirname(opus_path), exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", wav_path, "-ac", "1", "-ar", "24000",
         "-c:a", "libopus", "-b:a", bitrate, opus_path],
        check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True, choices=sorted(VOICES))
    ap.add_argument("--worklist", default=os.path.join(ROOT, "tools/audio-worklist.json"))
    ap.add_argument("--models", default="/downloads/voices")
    ap.add_argument("--seconds", type=float, default=100)
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    work = json.load(open(args.worklist))
    todo = [w for w in work if not os.path.exists(out_path(args.voice, w))]
    print("voice %s (%s): %d/%d remaining" % (args.voice, VOICES[args.voice]["name"], len(todo), len(work)))
    if not todo:
        print("done")
        return

    spec = VOICES[args.voice]
    tmp = "/tmp/gen-audio-%s" % args.voice
    os.makedirs(tmp, exist_ok=True)
    t0 = time.time()
    made = 0

    def flush(batch):
        """بيشفّر مجموعة wav في أمر ffmpeg واحد — أسرع بكتير من عملية لكل مقطع."""
        if not batch:
            return
        cmd = ["ffmpeg", "-v", "error", "-y"]
        for wav, opus in batch:
            cmd += ["-i", wav]
        for i, (wav, opus) in enumerate(batch):
            os.makedirs(os.path.dirname(opus), exist_ok=True)
            cmd += ["-map", "%d:a" % i, "-ac", "1", "-ar", "24000",
                    "-c:a", "libopus", "-b:a", "32k", opus]
        subprocess.run(cmd, check=True)
        for wav, _ in batch:
            os.remove(wav)

    batch = []
    if spec["engine"] == "kokoro":
        from kokoro_onnx import Kokoro
        import numpy as np
        k = Kokoro(os.path.join(args.models, "kokoro-v1.0.onnx"),
                   os.path.join(args.models, "voices-v1.0.bin"))
        for item in todo:
            if time.time() - t0 > args.seconds or (args.limit and made >= args.limit):
                break
            samples, sr = k.create(item["text"], voice=spec["model"], speed=0.95, lang="en-us")
            pcm = np.asarray(samples, dtype="float32")
            peak = float(np.max(np.abs(pcm)) or 1.0)
            if peak > 0.9:
                pcm = pcm * (0.9 / peak)
            wav = os.path.join(tmp, item["id"] + ".wav")
            with wave.open(wav, "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
                w.writeframes((pcm * 32767).astype("int16").tobytes())
            batch.append((wav, out_path(args.voice, item)))
            made += 1
            if len(batch) >= 25:
                flush(batch); batch = []
    else:
        from piper import PiperVoice
        model = os.path.join(args.models, spec["model"])
        pv = PiperVoice.load(model, config_path=model + ".json")
        for item in todo:
            if time.time() - t0 > args.seconds or (args.limit and made >= args.limit):
                break
            wav = os.path.join(tmp, item["id"] + ".wav")
            with wave.open(wav, "wb") as wf:
                pv.synthesize_wav(item["text"], wf)
            batch.append((wav, out_path(args.voice, item)))
            made += 1
            if len(batch) >= 25:
                flush(batch); batch = []
    flush(batch)

    left = len([w for w in work if not os.path.exists(out_path(args.voice, w))])
    print("made %d in %.0fs · remaining %d" % (made, time.time() - t0, left))


if __name__ == "__main__":
    main()
