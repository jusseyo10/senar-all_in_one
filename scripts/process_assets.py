from collections import deque
import math
import pathlib
import shutil
import sqlite3
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스")
PRESET_ICONS = ROOT / "장비판매프리셋" / "webui" / "static" / "icons"
APP_PUBLIC = ROOT / "추억길드" / "app" / "public"
LOCAL_APP = pathlib.Path(r"C:\Users\jusse\AppData\Local\SenariGuild\chueok-portal\app")
LOCAL_PUBLIC = LOCAL_APP / "public"
CALC_IMG = ROOT / "세나리스탯계산기" / "image"

# 1. Copy official gear set & stat icons from 장비판매프리셋 (read-only source)
for dst_icons in [APP_PUBLIC / "icons", LOCAL_PUBLIC / "icons"]:
    dst_icons.mkdir(parents=True, exist_ok=True)
    for icon_file in PRESET_ICONS.glob("*.png"):
        shutil.copy2(icon_file, dst_icons / icon_file.name)
print("Copied", len(list(PRESET_ICONS.glob("*.png"))), "official set & stat icons.")

# 2. Cleanly extract pet portraits (de-halo gradient bg + remove logo/copyright + tight square crop)
def clean_pet_banner(src_path: pathlib.Path) -> Image.Image | None:
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    if (w, h) == (1000, 314):
        # NamuWiki "(스탠딩일러스트)" text placeholder
        return None

    px = im.load()
    if w / h > 1.7:
        # Official 1000x424 Netmarble card with vertical linear gray gradient + top-right logo + bottom copyright
        # Sample clean background RGB per row y from x in [40..130] (far left of centered pet)
        bg_row = []
        for y in range(h):
            rs = sorted(px[x, y][0] for x in range(40, 120, 4))
            gs = sorted(px[x, y][1] for x in range(40, 120, 4))
            bs = sorted(px[x, y][2] for x in range(40, 120, 4))
            m = len(rs) // 2
            bg_row.append((rs[m], gs[m], bs[m]))

        # Mask outer border, far left/right, top-right logo (x>=760, y<=155), bottom copyright (y>=385)
        visited = [[False] * h for _ in range(w)]
        is_bg = [[False] * h for _ in range(w)]
        q = deque()

        for x in range(w):
            for y in range(h):
                outside = (
                    x < 150
                    or x > 840
                    or y < 6
                    or y >= 386
                    or (x >= 760 and y <= 158)
                )
                if outside:
                    visited[x][y] = True
                    is_bg[x][y] = True
                    q.append((x, y))

        def bg_dist(x: int, y: int) -> float:
            r, g, b, a = px[x, y]
            if a < 16:
                return 0.0
            br, bgc, bb = bg_row[y]
            return math.sqrt((r - br) ** 2 + (g - bgc) ** 2 + (b - bb) ** 2)

        # Flood-fill connected background where pixel closely matches row gradient bg
        TOL_HARD = 11.5
        while q:
            cx, cy = q.popleft()
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h and not visited[nx][ny]:
                    visited[nx][ny] = True
                    if bg_dist(nx, ny) <= TOL_HARD:
                        is_bg[nx][ny] = True
                        q.append((nx, ny))

        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        opx = out.load()
        for x in range(150, 841):
            for y in range(6, 386):
                if is_bg[x][y]:
                    continue
                r, g, b, a = px[x, y]
                # Check if adjacent to background for 1px anti-aliased de-haloing
                adj_bg = any(
                    is_bg[nx][ny]
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1))
                )
                if adj_bg:
                    d = bg_dist(x, y)
                    # Smooth ramp between 11.5 and 36.0 + color decontamination
                    alpha_f = max(0.0, min(1.0, (d - 9.0) / 27.0))
                    if alpha_f <= 0.03:
                        continue
                    br, bgc, bb = bg_row[y]
                    cr = int(max(0, min(255, (r - (1.0 - alpha_f) * br) / alpha_f)))
                    cg = int(max(0, min(255, (g - (1.0 - alpha_f) * bgc) / alpha_f)))
                    cb = int(max(0, min(255, (b - (1.0 - alpha_f) * bb) / alpha_f)))
                    opx[x, y] = (cr, cg, cb, int(a * alpha_f))
                else:
                    opx[x, y] = (r, g, b, a)
        im = out

    # Tight bounding box crop -> centered square 320x320
    bbox = im.getbbox()
    if not bbox:
        return None
    cropped = im.crop(bbox)
    cw, ch = cropped.size
    side = int(max(cw, ch) * 1.08)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(cropped, ((side - cw) // 2, (side - ch) // 2), cropped)
    return sq.resize((320, 320), Image.Resampling.LANCZOS)


# 3. Connect to D1 SQLite to read pets & accessories
wrangler_dirs = [
    ROOT / "추억길드" / "app" / ".wrangler" / "state" / "v3" / "d1" / "miniflare-D1DatabaseObject",
    LOCAL_APP / ".wrangler" / "state" / "v3" / "d1" / "miniflare-D1DatabaseObject",
]
active_dbs = []
for wd in wrangler_dirs:
    if wd.exists():
        active_dbs.extend(sorted(wd.glob("*.sqlite"), key=lambda p: p.stat().st_size, reverse=True)[:1])

conn = sqlite3.connect(active_dbs[0])
pets = conn.execute("SELECT id, name, rarity, image_path FROM pets ORDER BY id").fetchall()

out_dirs = [APP_PUBLIC / "image", LOCAL_PUBLIC / "image", CALC_IMG]
for d in out_dirs:
    d.mkdir(parents=True, exist_ok=True)

sql_lines = []
cleaned_count = 0
cleared_count = 0

for pid, name, rar, ip in pets:
    fn = ip.split("/")[-1] if ip else ""
    src = CALC_IMG / fn
    if not fn or not src.exists():
        continue
    res = clean_pet_banner(src)
    if res is None:
        sql_lines.append(f"UPDATE `pets` SET `image_path` = '' WHERE `id` = '{pid}';")
        cleared_count += 1
    else:
        new_fn = f"pet_clean_{pid}.png"
        for d in out_dirs:
            res.save(d / new_fn, "PNG")
        sql_lines.append(f"UPDATE `pets` SET `image_path` = '/image/{new_fn}' WHERE `id` = '{pid}';")
        cleaned_count += 1

print(f"Pets processed: {cleaned_count} crisp cutouts saved, {cleared_count} text placeholders cleared.")


# 4. Generate crisp, distinct 300x300 stylized ring icons for the 29 rings missing NamuWiki art
RING_THEMES = {
    # 희귀 (특수 패시브 - 7종): ornate silver-gold band + vivid glowing gem
    "근성의 반지":   ((212, 175, 95),  (235, 68, 68),   "octagon", "gold"),
    "기합의 반지":   ((225, 180, 90),  (255, 92, 45),   "diamond", "gold"),
    "철벽의 반지":   ((190, 205, 225), (56, 138, 255),  "shield",  "silver"),
    "건강의 반지":   ((215, 185, 100), (42, 205, 115),  "oval",    "gold"),
    "토벌의 반지":   ((205, 165, 95),  (220, 50, 120),  "diamond", "gold"),
    "공성의 반지":   ((220, 175, 85),  (245, 145, 35),  "octagon", "gold"),
    "섬멸의 반지":   ((185, 175, 215), (165, 70, 250),  "diamond", "silver"),
    # 고급 (기본 공격 상태이상 - 14종)
    "마법의 반지":   ((195, 205, 230), (90, 155, 255),  "oval",    "silver"),
    "시간의 반지":   ((215, 190, 120), (80, 225, 210),  "octagon", "gold"),
    "기회의 반지":   ((220, 195, 115), (255, 200, 45),  "diamond", "gold"),
    "저주의 반지":   ((155, 145, 175), (145, 55, 215),  "oval",    "dark"),
    "죽음의 반지":   ((140, 145, 165), (95, 70, 195),   "skull",   "dark"),
    "재앙의 반지":   ((175, 140, 145), (215, 45, 75),   "diamond", "dark"),
    "번뜩이는 반지": ((225, 205, 125), (255, 230, 65),  "diamond", "gold"),
    "공포의 반지":   ((150, 140, 170), (185, 60, 220),  "octagon", "dark"),
    "설원의 반지":   ((205, 225, 245), (95, 215, 255),  "diamond", "silver"),
    "매두사의 반지": ((165, 180, 155), (115, 210, 70),  "oval",    "bronze"),
    "꿈의 반지":     ((205, 185, 225), (235, 115, 230), "oval",    "silver"),
    "가시 반지":     ((185, 155, 125), (210, 75, 55),   "shield",  "bronze"),
    "샐러맨더의 반지":((215, 155, 95), (255, 105, 30),  "flame",   "gold"),
    "독사 반지":     ((155, 175, 145), (65, 215, 95),   "diamond", "dark"),
    # 일반 (능력치·유틸 - 8종)
    "복수의 반지":   ((190, 160, 130), (225, 75, 75),   "octagon", "bronze"),
    "보호의 반지":   ((195, 200, 210), (85, 165, 235),  "shield",  "silver"),
    "행운의 반지":   ((210, 190, 130), (245, 195, 65),  "oval",    "bronze"),
    "수호의 반지":   ((190, 198, 210), (75, 190, 155),  "shield",  "silver"),
    "집중의 반지":   ((195, 175, 145), (240, 135, 55),  "diamond", "bronze"),
    "자연의 반지":   ((180, 195, 165), (85, 205, 95),   "oval",    "bronze"),
    "적중의 반지":   ((195, 185, 205), (165, 115, 245), "diamond", "silver"),
    "저항의 반지":   ((195, 205, 215), (95, 195, 225),  "octagon", "silver"),
}

def draw_stylized_ring(band_rgb, gem_rgb, shape: str) -> Image.Image:
    # Draw at 600x600 then Lanczos downsample to 300x300 for razor-sharp anti-aliasing
    S = 600
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    br, bg, bb = band_rgb
    dark_outline = (28, 20, 16, 255)
    band_dark = (max(0, br - 75), max(0, bg - 75), max(0, bb - 75), 255)
    band_mid = (br, bg, bb, 255)
    band_light = (min(255, br + 48), min(255, bg + 48), min(255, bb + 45), 255)

    # Tilted ring band layer rotated -28 deg to match namu_ring_01 perspective!
    band_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band_layer)
    # Outer dark outline ellipse
    bd.ellipse([105, 175, 495, 515], fill=dark_outline)
    # Metallic outer rim
    bd.ellipse([117, 187, 483, 503], fill=band_dark)
    bd.ellipse([123, 191, 475, 493], fill=band_mid)
    # Specular highlight arc on band
    bd.arc([132, 200, 466, 482], start=190, end=345, fill=band_light, width=18)
    # Inner hole cutout (with inner shadow rim)
    bd.ellipse([178, 252, 422, 456], fill=band_dark)
    bd.ellipse([188, 264, 412, 448], fill=dark_outline)
    hole_mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(hole_mask).ellipse([196, 272, 404, 440], fill=255)
    band_layer.paste((0, 0, 0, 0), (0, 0), hole_mask)

    # Side star accents on band
    for sx, sy in [(148, 335), (452, 335)]:
        pts = [(sx, sy - 18), (sx + 7, sy - 6), (sx + 19, sy), (sx + 7, sy + 6), (sx, sy + 18), (sx - 7, sy + 6), (sx - 19, sy), (sx - 7, sy - 6)]
        bd.polygon(pts, fill=(*gem_rgb, 255), outline=dark_outline)

    band_layer = band_layer.rotate(24, resample=Image.Resampling.BICUBIC)
    im.alpha_composite(band_layer)

    # Top bezel + Gemstone mounted at (255, 195)
    bezel = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    zd = ImageDraw.Draw(bezel)
    cx, cy = 262, 198
    zd.ellipse([cx - 122, cy - 104, cx + 122, cy + 104], fill=dark_outline)
    zd.ellipse([cx - 110, cy - 92, cx + 110, cy + 92], fill=band_dark)
    zd.ellipse([cx - 102, cy - 86, cx + 102, cy + 84], fill=band_mid)
    zd.arc([cx - 94, cy - 78, cx + 94, cy + 76], start=185, end=355, fill=band_light, width=14)

    gr, gg, gb = gem_rgb
    gem_deep = (max(0, gr - 95), max(0, gg - 95), max(0, gb - 95), 255)
    gem_mid = (gr, gg, gb, 255)
    gem_bright = (min(255, gr + 75), min(255, gg + 75), min(255, gb + 75), 255)

    if shape in ("diamond", "flame"):
        gpts = [(cx, cy - 72), (cx + 76, cy - 8), (cx + 46, cy + 64), (cx - 46, cy + 64), (cx - 76, cy - 8)]
        in_pts = [(cx, cy - 42), (cx + 44, cy - 4), (cx + 26, cy + 38), (cx - 26, cy + 38), (cx - 44, cy - 4)]
        zd.polygon(gpts, fill=gem_deep, outline=dark_outline)
        zd.polygon([(cx, cy - 66), (cx + 68, cy - 8), (cx, cy + 56), (cx - 68, cy - 8)], fill=gem_mid)
        zd.polygon(in_pts, fill=gem_bright)
    elif shape == "shield":
        gpts = [(cx - 66, cy - 56), (cx + 66, cy - 56), (cx + 62, cy + 12), (cx, cy + 68), (cx - 62, cy + 12)]
        in_pts = [(cx - 40, cy - 34), (cx + 40, cy - 34), (cx + 36, cy + 8), (cx, cy + 42), (cx - 36, cy + 8)]
        zd.polygon(gpts, fill=gem_deep, outline=dark_outline)
        zd.polygon(in_pts, fill=gem_mid)
        zd.polygon([(cx - 22, cy - 22), (cx + 22, cy - 22), (cx, cy + 20)], fill=gem_bright)
    elif shape in ("octagon", "skull"):
        gpts = [
            (cx - 34, cy - 64), (cx + 34, cy - 64),
            (cx + 72, cy - 26), (cx + 72, cy + 26),
            (cx + 34, cy + 64), (cx - 34, cy + 64),
            (cx - 72, cy + 26), (cx - 72, cy - 26),
        ]
        in_pts = [
            (cx - 20, cy - 38), (cx + 20, cy - 38),
            (cx + 44, cy - 15), (cx + 44, cy + 15),
            (cx + 20, cy + 38), (cx - 20, cy + 38),
            (cx - 44, cy + 15), (cx - 44, cy - 15),
        ]
        zd.polygon(gpts, fill=gem_deep, outline=dark_outline)
        zd.polygon([(x, y) for x, y in gpts], fill=gem_mid)
        zd.polygon(in_pts, fill=gem_bright)
    else:
        zd.ellipse([cx - 76, cy - 62, cx + 76, cy + 62], fill=gem_deep, outline=dark_outline, width=6)
        zd.ellipse([cx - 66, cy - 52, cx + 66, cy + 52], fill=gem_mid)
        zd.ellipse([cx - 42, cy - 34, cx + 42, cy + 34], fill=gem_bright)

    # Crisp white specular glint on gem
    zd.polygon([(cx - 38, cy - 36), (cx - 12, cy - 48), (cx - 6, cy - 14), (cx - 34, cy - 6)], fill=(255, 255, 255, 235))
    zd.ellipse([cx + 16, cy + 12, cx + 32, cy + 26], fill=(255, 255, 255, 175))

    # Gold/silver prongs holding the gem
    for px_off, py_off in [(-72, -52), (72, -52), (-74, 48), (74, 48)]:
        zd.ellipse([cx + px_off - 14, cy + py_off - 14, cx + px_off + 14, cy + py_off + 14], fill=band_light, outline=dark_outline, width=4)

    im.alpha_composite(bezel)
    return im.resize((300, 300), Image.Resampling.LANCZOS)


for idx, (rname, (band_c, gem_c, shp, _)) in enumerate(RING_THEMES.items(), start=4):
    r_img = draw_stylized_ring(band_c, gem_c, shp)
    r_fn = f"ring_custom_{idx:02d}.png"
    for d in out_dirs:
        r_img.save(d / r_fn, "PNG")
    sql_lines.append(f"UPDATE `accessories` SET `image_path` = '/image/{r_fn}' WHERE `base_name` = '{rname}';")

print(f"Generated {len(RING_THEMES)} custom ring PNGs (32/32 rings now have images!).")

mig_path = ROOT / "추억길드" / "app" / "drizzle" / "0016_clean_pet_and_ring_assets.sql"
mig_path.write_text("\n".join(sql_lines) + "\n", encoding="utf-8")
for db_file in active_dbs:
    c = sqlite3.connect(db_file)
    c.executescript("\n".join(sql_lines))
    c.commit()
    c.close()
print("Applied 0016_clean_pet_and_ring_assets.sql to", len(active_dbs), "SQLite DBs.")
