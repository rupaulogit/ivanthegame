#!/usr/bin/env python3
"""Patch this repo so GitHub Pages can upload a static `dist/`.

`actions/upload-pages-artifact` archives `dist` unless `path` is set.
TanStack Start + Nitro (preset vercel) does not create that directory, so the
archive step dies with: tar: dist: Cannot open: No such file or directory.

What this does (idempotent):
  * vite.config.ts honours NITRO_PRESET and PAGES_BASE
  * the router basepath follows Vite BASE_URL (project pages live at /<repo>/)
  * package.json gains `build:pages`, which prerenders and stages `dist/`
  * every workflow that uploads a Pages artifact builds with `build:pages`
    and sets `path: dist`
  * if no such workflow exists, `.github/workflows/pages.yml` is created

    python3 scripts/patch_github_pages.py
    NITRO_PRESET=github_pages PAGES_BASE=/my-repo/ npm run build:pages
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VITE = ROOT / "vite.config.ts"
ROUTER = ROOT / "src" / "router.tsx"
PACKAGE = ROOT / "package.json"
WORKFLOWS = ROOT / ".github" / "workflows"

PAGES_BASE_EXPR = (
    "${{ github.event.repository.name == format('{0}.github.io', github.repository_owner)"
    " && '/' || format('/{0}/', github.event.repository.name) }}"
)

WORKFLOW = f"""name: Deploy GitHub Pages

on:
  push:
    branches: [main, master]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - name: Build static site
        env:
          NITRO_PRESET: github_pages
          PAGES_BASE: {PAGES_BASE_EXPR}
        run: npm run build:pages
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{{{ steps.deployment.outputs.page_url }}}}
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
"""

VITE_HEADER = """const pagesBase =
  process.env.PAGES_BASE && process.env.PAGES_BASE !== "/"
    ? process.env.PAGES_BASE.endsWith("/")
      ? process.env.PAGES_BASE
      : `${process.env.PAGES_BASE}/`
    : "/";
const nitroPreset = process.env.NITRO_PRESET || "vercel";

"""

ROUTER_OLD = """export function getRouter() {
  return createRouter({
    routeTree,
    rewrite: previewPathRewrite(),
"""

ROUTER_NEW = """export function getRouter() {
  const base = import.meta.env.BASE_URL;
  const basepath = !base || base === "/" ? undefined : base.replace(/\\/$/, "");
  return createRouter({
    routeTree,
    basepath,
    rewrite: previewPathRewrite(),
"""


def patch_vite(text: str) -> str:
    if "const nitroPreset" not in text:
        anchor = "export default defineConfig("
        if anchor not in text:
            raise SystemExit(f"vite config has no {anchor}")
        text = text.replace(anchor, VITE_HEADER + anchor, 1)
    text = text.replace(
        "export default defineConfig(({ command, isPreview }) => ({",
        "export default defineConfig(({ command, isPreview }) => ({\n  base: pagesBase,",
        1,
    ) if "base: pagesBase" not in text else text
    text = text.replace('preset: "vercel"', "preset: nitroPreset", 1)
    if "baseURL: pagesBase" not in text and 'baseURL: "/"' not in text:
        text = text.replace(
            "preset: nitroPreset,",
            'preset: nitroPreset,\n            baseURL: "/",',
            1,
        )
    if "prerender:routes" not in text:
        text = text.replace(
            'baseURL: "/",',
            """baseURL: "/",
            hooks: {
              "prerender:routes"(routes: Set<string>) {
                routes.add(pagesBase);
              },
              "prerender:generate"(route: { fileName?: string; contents?: string }) {
                const html = route.contents ?? "";
                if (html.includes("<html") && !route.fileName?.endsWith("404.html")) {
                  route.fileName = "index.html";
                } else if (route.fileName?.startsWith("/")) {
                  route.fileName = route.fileName.slice(1);
                }
              },
            },""",
            1,
        )
    text = text.replace(
        'serverDir: "./server",',
        'serverDir: nitroPreset === "vercel" ? "./server" : false,',
        1,
    )
    return text


def patch_router(text: str) -> str:
    if "basepath" in text:
        return text
    if ROUTER_OLD not in text:
        raise SystemExit("router.tsx did not match the expected getRouter()")
    return text.replace(ROUTER_OLD, ROUTER_NEW, 1)


def patch_package(text: str) -> str:
    script = '"build:pages": "node scripts/build-pages.mjs"'
    if '"build:pages"' in text:
        return re.sub(r'"build:pages":\s*"[^"]*"', script, text, count=1)
    needle = '"build":'
    if needle not in text:
        raise SystemExit("package.json has no build script")
    return text.replace(needle, script + ",\n    " + needle, 1)


def patch_build_command(text: str) -> str:
    return re.sub(r"(run:\s*)npm run build(?!:)", r"\1npm run build:pages", text)


def ensure_dist_path(text: str) -> str:
    lines = text.splitlines()
    out: list[str] = []
    for index, line in enumerate(lines):
        out.append(line)
        if "upload-pages-artifact" not in line or "uses:" not in line:
            continue
        window = "\n".join(lines[index : index + 8])
        if re.search(r"path\s*:", window):
            continue
        indent = re.match(r"^(\s*)", line).group(1)
        nxt = lines[index + 1] if index + 1 < len(lines) else ""
        if re.match(r"^\s*with:\s*$", nxt):
            continue
        out.append(f"{indent}  with:")
        out.append(f"{indent}    path: dist")
    text = "\n".join(out) + ("\n" if text.endswith("\n") else "")
    lines = text.splitlines()
    out = []
    for index, line in enumerate(lines):
        out.append(line)
        if not re.match(r"^\s*with:\s*$", line):
            continue
        prev = "\n".join(out[-8:])
        if "upload-pages-artifact" not in prev:
            continue
        rest = "\n".join(lines[index + 1 : index + 6])
        if re.search(r"path\s*:", rest):
            continue
        indent = re.match(r"^(\s*)", line).group(1)
        out.append(f"{indent}  path: dist")
    if text.endswith("\n"):
        return "\n".join(out) + "\n"
    return "\n".join(out)


def ensure_pages_env(text: str) -> str:
    if "NITRO_PRESET" in text:
        return text
    pattern = re.compile(r"^(\s*)-\s*run:\s*npm run build:pages\s*$", re.M)

    def repl(match: re.Match[str]) -> str:
        ind = match.group(1)
        return (
            f"{ind}- name: Build static site\n"
            f"{ind}  env:\n"
            f"{ind}    NITRO_PRESET: github_pages\n"
            f"{ind}    PAGES_BASE: {PAGES_BASE_EXPR}\n"
            f"{ind}  run: npm run build:pages"
        )

    return pattern.sub(repl, text)


def ensure_permissions(text: str) -> str:
    if "pages: write" in text and "id-token: write" in text:
        return text
    block = "permissions:\n  contents: read\n  pages: write\n  id-token: write\n\n"
    if text.startswith("name:"):
        # Keep the name as the first key; put permissions after the name line.
        lines = text.splitlines(keepends=True)
        return lines[0] + "\n" + block + "".join(lines[1:])
    return block + text


def patch_workflow(text: str) -> str:
    if "upload-pages-artifact" not in text:
        return text
    text = patch_build_command(text)
    text = ensure_pages_env(text)
    text = ensure_dist_path(text)
    text = ensure_permissions(text)
    return text


def write_if_changed(path: Path, text: str) -> bool:
    current = path.read_text(encoding="utf-8") if path.exists() else None
    if current == text:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return True


def apply_patches() -> list[str]:
    changed: list[str] = []
    for path, patch in (
        (VITE, patch_vite),
        (ROUTER, patch_router),
        (PACKAGE, patch_package),
    ):
        updated = patch(path.read_text(encoding="utf-8"))
        if write_if_changed(path, updated):
            changed.append(str(path.relative_to(ROOT)))
    workflow_files = []
    if WORKFLOWS.exists():
        workflow_files = sorted(WORKFLOWS.glob("*.yml")) + sorted(WORKFLOWS.glob("*.yaml"))
    pages_workflows = [path for path in workflow_files if "upload-pages-artifact" in path.read_text(encoding="utf-8")]
    if not pages_workflows:
        target = WORKFLOWS / "pages.yml"
        if write_if_changed(target, WORKFLOW):
            changed.append(str(target.relative_to(ROOT)))
    else:
        for path in pages_workflows:
            updated = patch_workflow(path.read_text(encoding="utf-8"))
            if write_if_changed(path, updated):
                changed.append(str(path.relative_to(ROOT)))
    return changed


def static_root(public: Path) -> Path:
    if (public / "index.html").is_file():
        return public
    nested = sorted(path.parent for path in public.glob("*/index.html"))
    if len(nested) == 1:
        return nested[0]
    raise SystemExit(
        "No index.html after the build. Expected .output/public "
        "(NITRO_PRESET=github_pages) or .vercel/output/static."
    )


def repair_site(dest: Path) -> None:
    """The prerender writes the SSR stylesheet hash and NULs inside route ids.

    The client bundle loads a different `styles-*.css`, and a NUL inside
    `i:""` makes the hydration script illegal. Fix both before upload.
    """
    index = dest / "index.html"
    text = index.read_bytes().replace(b"\0", b"").decode("utf-8")
    assets = dest / "assets"
    client_css = sorted(assets.glob("styles-*.css")) if assets.is_dir() else []
    ssr_assets = ROOT / "node_modules" / ".nitro" / "vite" / "services" / "ssr" / "assets"

    def on_disk(url: str) -> Path | None:
        rel = url.lstrip("/")
        direct = dest / rel
        if direct.is_file():
            return direct
        parts = rel.split("/", 1)
        if len(parts) == 2 and (dest / parts[1]).is_file():
            return dest / parts[1]
        return None

    def place(url: str, name: str) -> None:
        parts = url.lstrip("/").split("/", 1)
        target = dest / (parts[1] if len(parts) == 2 else url.lstrip("/"))
        target.parent.mkdir(parents=True, exist_ok=True)
        if name.endswith(".webmanifest"):
            base = "/" + parts[0] + "/" if len(parts) == 2 else "/"
            if base.startswith("/__grok"):
                base = "/"
            icon = f"{base}__grok/icon-180.png"
            target.write_text(
                json.dumps(
                    {
                        "name": "Иван и Тридевятый Ларец",
                        "short_name": "Ларец",
                        "start_url": base,
                        "scope": base,
                        "display": "standalone",
                        "background_color": "#1E1A2E",
                        "theme_color": "#1E1A2E",
                        "icons": [{"src": icon, "sizes": "180x180", "type": "image/png"}],
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            return
        source = ssr_assets / name
        if source.is_file() and not target.exists():
            shutil.copyfile(source, target)

    def mapped(url: str) -> str:
        if not url.startswith("/") or on_disk(url) is not None:
            return url
        name = Path(url).name
        if name.endswith(".css") and client_css:
            return url[: url.rfind("/") + 1] + client_css[0].name
        if name.endswith(".webmanifest") or (ssr_assets / name).is_file():
            place(url, name)
        return url

    text = re.sub(r'(href|src)="([^"]+)"', lambda m: f'{m.group(1)}="{mapped(m.group(2))}"', text)
    missing = []
    for url in re.findall(r'(?:href|src)="([^"]+)"', text):
        if url.startswith("/") and Path(url).suffix in {".js", ".css", ".svg", ".woff", ".woff2", ".png", ".webmanifest"}:
            if on_disk(url) is None:
                missing.append(url)
    if missing:
        raise SystemExit("Pages HTML references missing files: " + ", ".join(missing))
    index.write_text(text, encoding="utf-8")
    shutil.copyfile(index, dest / "404.html")


def stage_dist() -> Path:
    candidates = [ROOT / ".output" / "public", ROOT / ".vercel" / "output" / "static"]
    source = next((path for path in candidates if path.is_dir()), None)
    if source is None:
        raise SystemExit("Static build output not found. Run vite build with NITRO_PRESET=github_pages first.")
    root = static_root(source)
    index = root / "index.html"
    if not index.is_file() or index.stat().st_size < 500:
        raise SystemExit(f"{index} is missing or empty — the prerender did not produce a page")
    dest = ROOT / "dist"
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(root, dest)
    stray = dest / "index"
    if stray.is_file() and stray.stat().st_size == 0:
        stray.unlink()
    (dest / ".nojekyll").write_text("", encoding="utf-8")
    repair_site(dest)
    return dest


def self_check() -> None:
    sample = """name: Deploy
on: push
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
      - uses: actions/deploy-pages@v4
"""
    patched = patch_workflow(sample)
    if "npm run build:pages" not in patched:
        raise SystemExit("self-check: build command was not rewritten")
    if "path: dist" not in patched:
        raise SystemExit("self-check: dist path was not added")
    if "NITRO_PRESET: github_pages" not in patched:
        raise SystemExit("self-check: preset env was not added")
    if "pages: write" not in patched:
        raise SystemExit("self-check: pages permission was not added")
    again = patch_workflow(patched)
    if again != patched:
        raise SystemExit("self-check: workflow patch is not idempotent")
    vite = patch_vite(patch_vite(VITE.read_text(encoding="utf-8")))
    if vite.count("base: pagesBase") != 1 or vite.count("preset: nitroPreset") != 1:
        raise SystemExit("self-check: vite patch is not idempotent")


def main() -> None:
    parser = argparse.ArgumentParser(description="Patch the repo for GitHub Pages or stage dist/")
    parser.add_argument(
        "--stage-dist",
        action="store_true",
        help="copy the static Nitro output to dist/ (used by build:pages)",
    )
    parser.add_argument("--check", action="store_true", help="run the patch self-check and exit")
    args = parser.parse_args()
    if args.check:
        self_check()
        print("patch self-check ok")
        return
    if args.stage_dist:
        dest = stage_dist()
        print(f"staged {dest.relative_to(ROOT)} ({sum(1 for _ in dest.rglob('*') if _.is_file())} files)")
        return
    changed = apply_patches()
    self_check()
    if changed:
        print("patched:")
        for name in changed:
            print(f"  {name}")
    else:
        print("already patched")


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        sys.exit(0)
