"""Download all 32 6-star accessory ring icons from NamuWiki and generate 0015_ring_images.sql."""
import json
import os
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
URL = "https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%EC%9E%A5%EB%B9%84"

WORKSPACE_IMG_DIR = Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스\세나리스탯계산기\image")
LOCAL_IMG_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "SenariGuild" / "chueok-portal" / "app" / "public" / "image"
OUT_SQL = Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스\추억길드\app\drizzle\0015_ring_images.sql")


class RingImgParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.heading = ""
        self.in_h = False
        self.h_buf = []
        self.t_depth = 0
        self.ring_imgs: dict[str, list[str]] = {}

    def handle_starttag(self, tag, attrs):
        attrs_d = dict(attrs)
        if tag in ("h2", "h3", "h4"):
            self.in_h = True
            self.h_buf = []
        elif tag == "table":
            self.t_depth += 1
        elif tag == "img" and self.t_depth >= 1 and re.match(r"^3\.[1-4]\.\d+\.", self.heading):
            base_name = re.sub(r"^3\.\d+\.\d+\.\s*", "", self.heading).strip()
            src = attrs_d.get("data-src") or attrs_d.get("src") or ""
            if src.startswith("//"):
                src = "https:" + src
            if src.startswith("https://i.namu.wiki/"):
                arr = self.ring_imgs.setdefault(base_name, [])
                if src not in arr:
                    arr.append(src)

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
    html = urlopen(Request(URL, headers=HEADERS), timeout=25).read().decode("utf-8", "replace")
    p = RingImgParser()
    p.feed(html)
    print(f"Found {len(p.ring_imgs)} ring families with images.")

    WORKSPACE_IMG_DIR.mkdir(parents=True, exist_ok=True)
    if LOCAL_IMG_DIR.parent.exists():
        LOCAL_IMG_DIR.mkdir(parents=True, exist_ok=True)

    sql_lines = ["ALTER TABLE `accessories` ADD COLUMN `image_path` text DEFAULT '' NOT NULL;"]
    saved = 0
    for idx, (base_name, urls) in enumerate(p.ring_imgs.items(), start=1):
        # 3rd image is 6★ ring icon (fallback to last available)
        url = urls[-1]
        ext = ".webp"
        if ".png" in url.lower():
            ext = ".png"
        elif ".jpg" in url.lower() or ".jpeg" in url.lower():
            ext = ".jpg"
        fname = f"namu_ring_{idx:02d}{ext}"
        dst1 = WORKSPACE_IMG_DIR / fname
        if not dst1.exists():
            try:
                dst1.write_bytes(urlopen(Request(url, headers=HEADERS), timeout=15).read())
            except Exception as e:
                print(f"Failed {base_name}: {e}")
                continue
        if LOCAL_IMG_DIR.exists():
            shutil.copy2(dst1, LOCAL_IMG_DIR / fname)
        safe_bn = base_name.replace("'", "''")
        sql_lines.append(f"UPDATE `accessories` SET `image_path` = '/image/{fname}' WHERE `base_name` = '{safe_bn}';")
        saved += 1

    OUT_SQL.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")
    print(f"Saved {saved} ring icons & wrote {OUT_SQL}")


if __name__ == "__main__":
    main()
