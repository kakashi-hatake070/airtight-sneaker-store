#!/usr/bin/env python3
"""Offline sanity checks for the React frontend.

The machine this project was authored on had no access to the npm registry, so
`vite build` could not be run. These checks cover the mistakes a build would
normally catch first: unbalanced brackets, imports pointing at files that do
not exist, named imports that the target file never exports, calls to API
helpers that are not defined, CSS classes referenced but never styled, and
frontend requests aimed at backend routes that do not exist.

Run from the project root:  python3 tools/verify_frontend.py
"""

from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "frontend" / "src"
STYLES = SRC / "styles.css"
BACKEND_MAIN = ROOT / "backend" / "app" / "main.py"

PAIRS = {")": "(", "]": "[", "}": "{"}
OPENERS = set(PAIRS.values())

problems: list[str] = []
warnings: list[str] = []


def strip_code(text: str) -> str:
    """Blank out comments and string bodies so brackets inside them don't count.

    Template literals keep their ${...} expressions, because those contain real
    code whose brackets do need to balance.
    """
    out = []
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""

        if ch == "/" and nxt == "/":
            while i < n and text[i] != "\n":
                i += 1
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i < n and not (text[i] == "*" and i + 1 < n and text[i + 1] == "/"):
                i += 1
            i += 2
            continue
        if ch in "'\"":
            quote, i = ch, i + 1
            while i < n and text[i] != quote:
                i += 2 if text[i] == "\\" else 1
            i += 1
            out.append('""')
            continue
        if ch == "`":
            i += 1
            while i < n and text[i] != "`":
                if text[i] == "\\":
                    i += 2
                    continue
                if text[i] == "$" and i + 1 < n and text[i + 1] == "{":
                    depth, i = 1, i + 2
                    out.append("(")
                    while i < n and depth:
                        if text[i] == "{":
                            depth += 1
                        elif text[i] == "}":
                            depth -= 1
                            if depth == 0:
                                break
                        out.append(text[i])
                        i += 1
                    out.append(")")
                    i += 1
                    continue
                i += 1
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def check_brackets(path: pathlib.Path, code: str) -> None:
    stack: list[tuple[str, int]] = []
    line = 1
    for ch in code:
        if ch == "\n":
            line += 1
        elif ch in OPENERS:
            stack.append((ch, line))
        elif ch in PAIRS:
            if not stack:
                problems.append(f"{path.name}: stray '{ch}' on line {line}")
                return
            opener, opened_at = stack.pop()
            if opener != PAIRS[ch]:
                problems.append(
                    f"{path.name}: '{opener}' opened on line {opened_at} "
                    f"closed by '{ch}' on line {line}"
                )
                return
    if stack:
        opener, opened_at = stack[-1]
        problems.append(f"{path.name}: '{opener}' on line {opened_at} is never closed")


def resolve(source: pathlib.Path, spec: str) -> pathlib.Path | None:
    base = (source.parent / spec).resolve()
    for candidate in (base, base.with_suffix(".js"), base.with_suffix(".jsx"),
                      base / "index.js", base / "index.jsx"):
        if candidate.is_file():
            return candidate
    return None


def exported_names(path: pathlib.Path) -> set[str]:
    text = path.read_text()
    names = set(re.findall(r"^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)",
                           text, re.M))
    for group in re.findall(r"^export\s*\{([^}]*)\}", text, re.M):
        for piece in group.split(","):
            piece = piece.strip()
            if piece:
                names.add(piece.split()[-1])
    if re.search(r"^export\s+default\b", text, re.M):
        names.add("default")
    return names


IMPORT_RE = re.compile(r"import\s+([^;'\"]*?)\s*from\s*['\"]([^'\"]+)['\"]")


def check_imports(path: pathlib.Path, raw: str) -> None:
    for clause, spec in IMPORT_RE.findall(raw):
        if not spec.startswith("."):
            continue                                    # package, installed by npm
        if spec.endswith(".css"):
            if not (path.parent / spec).resolve().is_file():
                problems.append(f"{path.name}: missing stylesheet {spec}")
            continue
        target = resolve(path, spec)
        if target is None:
            problems.append(f"{path.name}: imports '{spec}', which does not exist")
            continue
        available = exported_names(target)
        clause = clause.strip()
        default_part, _, named_part = clause.partition("{")
        if default_part.strip().rstrip(",").strip() and "default" not in available:
            problems.append(f"{path.name}: {target.name} has no default export")
        for piece in named_part.rstrip("}").split(","):
            piece = piece.strip()
            if not piece:
                continue
            name = piece.split()[0]
            if name and name not in available:
                problems.append(f"{path.name}: {target.name} does not export '{name}'")


def check_api_calls() -> None:
    api_text = (SRC / "api.js").read_text()
    defined = set(re.findall(r"^\s{2}(\w+):", api_text, re.M))
    for path in sorted(SRC.rglob("*.js*")):
        for name in set(re.findall(r"\bapi\.(\w+)\s*\(", path.read_text())):
            if name not in defined:
                problems.append(f"{path.name}: api.{name}() is not defined in api.js")


def check_routes() -> None:
    backend = BACKEND_MAIN.read_text()
    routes = set()
    for method, route in re.findall(r'@app\.(get|post|patch|delete)\("([^"]+)"\)', backend):
        routes.add((method.upper(), re.sub(r"\{[^}]+\}", "*", route)))

    api_text = (SRC / "api.js").read_text()
    calls = re.findall(r"request\(\s*[`'\"]([^`'\"]+)[`'\"](.*?)\)", api_text, re.S)
    for path, tail in calls:
        method = (re.search(r"method:\s*'(\w+)'", tail) or [None, "GET"])[1]
        wanted = "/api" + re.sub(r"\$\{[^}]*\}", "*", path).split("?")[0]
        wanted = wanted.rstrip("/") or "/api"
        if (method, wanted) not in routes:
            problems.append(f"api.js calls {method} {wanted}, which the backend does not serve")


def check_classes() -> None:
    css = STYLES.read_text()
    styled = set(re.findall(r"\.([a-zA-Z][\w-]*)", css))
    used: dict[str, str] = {}
    for path in sorted(SRC.rglob("*.jsx")):
        text = path.read_text()
        for group in re.findall(r'className="([^"{}]+)"', text):
            for name in group.split():
                used.setdefault(name, path.name)
        for group in re.findall(r"className=\{`([^`]+)`\}", text):
            for name in re.sub(r"\$\{[^}]*\}", " ", group).split():
                used.setdefault(name, path.name)
    for name, where in sorted(used.items()):
        if name not in styled:
            warnings.append(f"{where}: class '{name}' has no CSS rule")


def main() -> int:
    files = sorted(SRC.rglob("*.js")) + sorted(SRC.rglob("*.jsx"))
    for path in files:
        raw = path.read_text()
        check_brackets(path, strip_code(raw))
        check_imports(path, raw)
    check_api_calls()
    check_routes()
    check_classes()

    print(f"checked {len(files)} frontend files")
    for note in warnings:
        print(f"  warning  {note}")
    for note in problems:
        print(f"  PROBLEM  {note}")
    if problems:
        print(f"\n{len(problems)} problem(s) found")
        return 1
    print(f"\nno problems found ({len(warnings)} warning(s))")
    return 0


if __name__ == "__main__":
    sys.exit(main())
