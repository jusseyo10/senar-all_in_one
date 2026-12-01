"""Download all 44 pet portrait images from NamuWiki and update parse_gear_and_pets / D1 pets.image_path."""
import os
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
URL = "https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%ED%8E%AB"

WORKSPACE_IMG_DIR = Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스\세나리스탯계산기\image")
LOCAL_IMG_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "SenariGuild" / "chueok-portal" / "app" / "public" / "image"
OUT_MAP = Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스\추억길드\scripts\pet_images_map.json")


class PetImgParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.heading = ""
        self.in_h = False
        self.h_buf = []
        self.t_depth = 0
        self.pet_imgs: dict[str, str] = {}

    def handle_starttag(self, tag, attrs):
        attrs_d = dict(attrs)
        if tag in ("h2", "h3", "h4"):
            self.in_h = True
            self.h_buf = []
        elif tag == "table":
            self.t_depth += 1
        elif tag == "img" and self.t_depth >= 1 and re.match(r"^\d+\.\d+\.\d+\.", self.heading):
            pet_name = re.sub(r"^\d+\.\d+\.\d+\.\s*", "", self.heading).strip()
            src = attrs_d.get("data-src") or attrs_d.get("src") or ""
            if src.startswith("//"):
                src = "https:" + src
            if src.startswith("https://i.namu.wiki/") and pet_name not in self.pet_imgs:
                self.pet_imgs[pet_name] = src

    def handle_data(self, data):
        if self.in_h:
            self.h_buf.append(data)

    def handle_endtag(self, tag):
        if tag in ("h2", "h3", "h4") and self.in_h:
            self.in_h = False
            h = re.sub(r"\[편집\]", "", "".join(self.h_buf)).strip()
            if h:
                self.heading = h
        elif tag == "table":
            self.t_depth = max(0, self.t_depth - 1)


def main():
    import json
    html = urlopen(Request(URL, headers=HEADERS), timeout=20).read().decode("utf-8", "replace")
    p = PetImgParser()
    p.feed(html)
    print(f"Found {len(p.pet_imgs)} pet images on NamuWiki.")

    WORKSPACE_IMG_DIR.mkdir(parents=True, exist_ok=True)
    if LOCAL_IMG_DIR.parent.exists():
        LOCAL_IMG_DIR.mkdir(parents=True, exist_ok=True)

    mapping: dict[str, str] = {}
    for idx, (name, url) in enumerate(p.pet_imgs.items(), start=1):
        ext = ".webp"
        if ".png" in url.lower():
            ext = ".png"
        elif ".jpg" in url.lower() or ".jpeg" in url.lower():
            ext = ".jpg"
        fname = f"namu_pet_{idx:02d}{ext}"
        dst1 = WORKSPACE_IMG_DIR / fname
        if not dst1.exists():
            try:
                data = urlopen(Request(url, headers=HEADERS), timeout=15).read()
                dst1.write_bytes(data)
            except Exception as e:
                print(f"Failed {name}: {e}")
                continue
        if LOCAL_IMG_DIR.exists():
            shutil.copy2(dst1, LOCAL_IMG_DIR / fname)
        mapping[name] = f"/image/{fname}"

    OUT_MAP.write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(mapping)} pet portrait images & wrote {OUT_MAP}")


if __name__ == "__main__":
    main()
