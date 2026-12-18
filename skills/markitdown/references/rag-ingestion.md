# RAG ingestion recipes

## Batch conversion with a manifest

```python
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from markitdown import MarkItDown, __version__

SRC, DST = Path(sys.argv[1]), Path(sys.argv[2])
EXTS = {".pdf", ".docx", ".pptx", ".xlsx", ".html", ".epub", ".csv"}
MAX_BYTES = 100 * 2**20

md = MarkItDown()
manifest = []
for path in sorted(SRC.rglob("*")):
    if path.is_symlink() or not path.is_file() or path.suffix.lower() not in EXTS:
        continue
    out = DST / path.relative_to(SRC).with_name(path.name + ".md")
    entry = {"source": str(path.relative_to(SRC)), "bytes": path.stat().st_size}
    if out.exists():
        entry["status"] = "skipped_exists"
    elif entry["bytes"] > MAX_BYTES:
        entry["status"] = "skipped_too_large"
    else:
        try:
            text = md.convert_local(path).markdown
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            front = (f"---\nsource: {entry['source']}\nsha256: {digest}\n"
                     f"converter: markitdown {__version__}\n"
                     f"converted: {datetime.now(timezone.utc).isoformat()}\n---\n\n")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(front + text, encoding="utf-8")
            entry.update(status="ok", chars=len(text))
        except Exception as exc:  # record and continue
            entry.update(status="error", error=type(exc).__name__)
    manifest.append(entry)

DST.mkdir(parents=True, exist_ok=True)
(DST / "manifest.json").write_text(json.dumps(manifest, indent=2))
```

Check `__version__` import against the installed version. If it fails, read the version with `importlib.metadata.version("markitdown")`.

## Flag weak conversions

A converted PDF with fewer than about 200 characters per page probably needs OCR. Get the page count with `pypdf` and compare.

## Heading-aware chunking

```python
import re

def chunk_markdown(text, max_chars=4000, overlap=400):
    sections, path, buf = [], [], []
    for line in text.splitlines():
        m = re.match(r"^(#{1,6})\s+(.*)", line)
        if m:
            if buf:
                sections.append((" > ".join(path), "\n".join(buf)))
                buf = []
            level = len(m.group(1))
            path = path[: level - 1] + [m.group(2).strip()]
        buf.append(line)
    if buf:
        sections.append((" > ".join(path), "\n".join(buf)))

    chunks = []
    for heading, body in sections:
        start = 0
        while start < len(body):
            end = min(len(body), start + max_chars)
            cut = body.rfind("\n\n", start, end)
            if end < len(body) and cut > start:
                end = cut
            chunks.append({"heading_path": heading, "text": body[start:end]})
            if end == len(body):
                break
            start = max(end - overlap, start + 1)
    return chunks
```

Count tokens with the tokenizer of the embedding model instead of characters when the limit is strict.

## Metadata to store per chunk

| Field | Why |
|---|---|
| Source path and file hash | Trace and deduplicate |
| Heading path | Context for retrieval and display |
| Chunk index | Order and neighbor expansion |
| Converter name and version | Re-run when the converter changes |
| Access level of the source | Filter results by user permission |

## Remote files

Fetch URLs with your own HTTP client. Allow only HTTPS, set timeouts and a size limit, and block private and loopback addresses. Then pass the response to `convert_response`. Do not give user URLs to `convert` directly.
