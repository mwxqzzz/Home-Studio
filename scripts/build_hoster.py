from pathlib import Path
import shutil

source = Path.cwd()
output = Path("build-site")
if output.exists():
    shutil.rmtree(output)
output.mkdir()

for item in source.iterdir():
    if item.is_file() and item.suffix in {".html", ".css", ".js", ".xml"}:
        shutil.copy2(item, output / item.name)
for folder in ("assets", "content"):
    shutil.copytree(source / folder, output / folder)

old_url = "https://mwxqzzz.github.io/Home-Studio/"
for name in ("index.html", "sitemap.xml"):
    path = output / name
    content = path.read_text(encoding="utf-8")
    if old_url not in content:
        raise RuntimeError(f"Expected old URL missing from {name}")
    path.write_text(content.replace(old_url, "https://home-studio.by/"), encoding="utf-8")

page = output / "404.html"
content = page.read_text(encoding="utf-8")
if "/Home-Studio/" not in content:
    raise RuntimeError("Expected 404 paths missing")
page.write_text(content.replace("/Home-Studio/", "/"), encoding="utf-8")

privacy = output / "privacy.html"
content = privacy.read_text(encoding="utf-8")
old = 'Сайт размещён на GitHub Pages. GitHub сообщает, что сохраняет IP-адрес посетителя в целях безопасности. Подробнее в <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">политике GitHub</a>.'
new = "Сайт размещён на Hoster.by."
if old not in content:
    raise RuntimeError("Privacy hosting description changed, review before deploying")
privacy.write_text(content.replace(old, new), encoding="utf-8")

(output / "robots.txt").write_text(
    "User-agent: *\nAllow: /\nSitemap: https://home-studio.by/sitemap.xml\n",
    encoding="utf-8",
)
