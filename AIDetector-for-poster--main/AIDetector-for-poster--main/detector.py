import argparse
import os
import sys

from dotenv import load_dotenv
from PIL import Image

load_dotenv()

AI_KEYWORDS = ["midjourney", "dall-e", "dalle", "stable diffusion", "comfyui",
               "automatic1111", "firefly", "openai", "c2pa", "ai generated", "sdxl"]

def check_metadata(path: str) -> list[str]:
    """Sinyal 1: cari jejak AI di metadata, termasuk C2PA (Content Credentials)."""
    findings = []

    with open(path, "rb") as f:
        raw = f.read().lower()
    if b"c2pa" in raw:
        findings.append("c2pa (content credentials ada)")

    img = Image.open(path)
    texts = [f"{k}={v}" for k, v in img.info.items() if isinstance(v, (str, bytes))]
    for tag, value in img.getexif().items():
        texts.append(f"{tag}={value}")
    blob = " ".join(map(str, texts)).lower()
    for kw in AI_KEYWORDS + ["gemini", "google ai"]:
        if kw in blob:
            findings.append(kw)
    return findings

def score_local(path: str, model_name: str) -> float:
    """Jalanin model detektor dari Hugging Face. Nama model bisa diganti lewat --model."""
    from transformers import pipeline

    clf = pipeline("image-classification", model=model_name)
    results = clf(Image.open(path).convert("RGB"))

    for r in results:
        label = r["label"].lower()
        if any(k in label for k in ("artificial", "ai", "fake", "generated")):
            return float(r["score"])
    raise RuntimeError(f"Label model nggak dikenali: {results}")

def score_local(path: str, model_name: str) -> float:
    from transformers import pipeline

    clf = pipeline("image-classification", model=model_name)
    results = clf(Image.open(path).convert("RGB"))

    for r in results:
        if r["label"].lower() in ("artificial", "ai", "fake"):
            return float(r["score"])
    raise RuntimeError(f"Label model nggak dikenali: {results}")


def score_api(path: str) -> float:
    """Sinyal 2 (mode API): kirim gambar ke Sightengine, ambil skor AI-generated."""
    import requests

    user, secret = os.getenv("DETECTOR_USER"), os.getenv("DETECTOR_SECRET")
    if not user or not secret:
        sys.exit("DETECTOR_USER / DETECTOR_SECRET belum diisi di .env")

    with open(path, "rb") as f:
        resp = requests.post(
            "https://api.sightengine.com/1.0/check.json",
            files={"media": f},
            data={"models": "genai", "api_user": user, "api_secret": secret},
            timeout=30,
        )
    resp.raise_for_status()
    return float(resp.json()["type"]["ai_generated"])

def decide(score: float, threshold: float, meta: list[str]) -> str:
    """Keputusan akhir: review kalau skor tinggi ATAU ada jejak AI di metadata."""
    if score >= threshold or meta:
        return "PERLU REVIEW PANITIA"
    return "AMAN (skor di bawah threshold, metadata bersih)"

def main():
    parser = argparse.ArgumentParser(description="Deteksi poster hasil AI")
    parser.add_argument("image", help="path file poster (png/jpg/webp)")
    parser.add_argument("--mode", choices=["local", "api"], default="local")
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--model", default="Smogy/SMOGY-Ai-images-detector")
    args = parser.parse_args()

    if not os.path.isfile(args.image):
        sys.exit(f"File nggak ditemukan: {args.image}\n"
                 f"Folder sekarang: {os.getcwd()}")

    meta = check_metadata(args.image)

    score = score_local(args.image, args.model) if args.mode == "local" else score_api(args.image)

    verdict = decide(score, args.threshold, meta)

    print(f"File       : {args.image}")
    print(f"Mode       : {args.mode}")
    print(f"Metadata   : {', '.join(meta) if meta else 'tidak ada jejak AI'}")
    print(f"Skor AI    : {score:.4f}  (threshold {args.threshold})")
    print(f"Keputusan  : {verdict}")
    if meta and score < args.threshold:
        print("Catatan    : skor model rendah, tapi metadata nunjukin jejak AI")

if __name__ == "__main__":
    main()
