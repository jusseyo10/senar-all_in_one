import json
from pathlib import Path

m = json.loads(Path(r"추억길드\scripts\pet_images_map.json").read_text(encoding="utf-8"))
lines = ["ALTER TABLE `pets` ADD COLUMN `image_path` text DEFAULT '' NOT NULL;"]
for name, img_path in m.items():
    safe_name = name.replace("'", "''")
    lines.append(f"UPDATE `pets` SET `image_path` = '{img_path}' WHERE `name` = '{safe_name}';")

out = Path(r"추억길드\app\drizzle\0014_pet_images.sql")
out.write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"Wrote {out} ({len(m)} updates)")
