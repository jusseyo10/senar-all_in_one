import re
from urllib.request import Request, urlopen

H = {"User-Agent": "Mozilla/5.0"}
html = urlopen(Request("https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%EC%9E%A5%EB%B9%84", headers=H), timeout=20).read().decode("utf-8", "replace")
imgs = list(dict.fromkeys(re.findall(r"https://i\.namu\.wiki/i/[A-Za-z0-9_\-.]+", html)))
print("Unique namu images on equipment page:", len(imgs))
for u in imgs[:12]:
    print(" ", u[:95])
