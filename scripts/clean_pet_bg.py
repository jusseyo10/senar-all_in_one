"""Remove outer near-white background from downloaded pet images via corner flood-fill (preserving pet colors!)."""
import os
import shutil
from collections import deque
from pathlib import Path
from PIL import Image

WORKSPACE_IMG_DIR = Path(r"c:\Users\jusse\OneDrive\workspace_giwook\세븐나이츠리버스\세나리스탯계산기\image")
LOCAL_IMG_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "SenariGuild" / "chueok-portal" / "app" / "public" / "image"


def remove_white_bg_floodfill(img_path: Path) -> bool:
    im = Image.open(img_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    def is_white(r: int, g: int, b: int, a: int) -> bool:
        return a > 0 and r >= 238 and g >= 238 and b >= 238

    # Check if corners are opaque white; if already transparent, skip!
    corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    white_corners = [c for c in corners if is_white(*px[c[0], c[1]])]
    if not white_corners:
        return False

    visited = bytearray(w * h)
    q = deque()
    # Seed all white border pixels
    for x in range(w):
        for y in (0, h - 1):
            if is_white(*px[x, y]):
                visited[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y * w + x] and is_white(*px[x, y]):
                visited[y * w + x] = 1
                q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx] and is_white(*px[nx, ny]):
                    visited[idx] = 1
                    q.append((nx, ny))

    im.save(img_path, format="WEBP", quality=92, lossless=False)
    if LOCAL_IMG_DIR.exists():
        shutil.copy2(img_path, LOCAL_IMG_DIR / img_path.name)
    return True


def main():
    cleaned = 0
    total = 0
    for p in sorted(WORKSPACE_IMG_DIR.glob("namu_pet_*")):
        total += 1
        if remove_white_bg_floodfill(p):
            cleaned += 1
    print(f"Processed {total} pet images, removed outer white bg on {cleaned} images.")


if __name__ == "__main__":
    main()
