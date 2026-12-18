# Search and extract

Official docs: [Parallel docs](https://docs.parallel.ai), [CLI guide](https://docs.parallel.ai/integrations/cli). Checked against `parallel-web-tools` 0.9.3. Search is `POST /v1/search` and Extract is `POST /v1/extract` on `https://api.parallel.ai`, with the `x-api-key` header.

## Search

```bash
parallel-cli search "What changed in the PyTorch 2.6 release for torch.compile?" \
  -q "PyTorch 2.6 release notes torch.compile" \
  --include-domains pytorch.org,github.com \
  --after-date 2025-01-01 \
  --mode basic --max-results 10 --json
```

Modes:

| Mode | Use when |
|---|---|
| `turbo` | Latency matters most |
| `fast` | Most agent lookups |
| `basic` | Longer excerpts. Default of CLI 0.9.3. |
| `advanced` | A hard query that needs more search work |

Options:

- The positional argument is a natural-language objective. `-q` adds short keyword queries. Repeat it for several queries.
- `--include-domains` and `--exclude-domains` take a comma-separated list.
- `--after-date YYYY-MM-DD` filters on publication date. It does not force a fresh crawl.
- `--max-age-seconds 600 --disable-cache-fallback` forces content no older than 10 minutes (minimum 600), or a visible failure.
- `--excerpt-max-chars-per-result N` (minimum 1000) and `--excerpt-max-chars-total N` bound the size of the output.
- `--session-id <id>` groups related search and extract calls.
- `-o file.json` saves the output.

Output: `search_id`, `session_id`, `status`, `results` (`title`, `url`, `publish_date` or null, excerpts), `usage`, `warnings`. There is no pagination. Do not infer a missing date.

## Extract

```bash
parallel-cli extract "https://arxiv.org/abs/2309.06180" \
  --objective "Method, benchmarks, main results and limitations" --json

parallel-cli extract "https://example.org/paper.pdf" --full-content --full-content-max-chars 200000 --json
```

- Up to 20 URLs per API call.
- `--objective` and `-q` focus the excerpts. `--full-content` adds the full page text.
- `--timeout-seconds N` bounds the live fetch.
- Output has `results` and `errors`. Each error has the URL, `error_type` and an optional HTTP status. Compare both lists with the URLs you sent.
- Use only `http` or `https` URLs that the user gave or that came from search results.
- Full content can be truncated by your bound. An excerpt or a failed fetch does not prove that the page lacks the information.
- An arXiv `/abs/` page is good for metadata. Extract the PDF when you need the full text.
