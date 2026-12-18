# Output and options

## Python objects

| Object | Fields |
|---|---|
| `ParseResult` | `pages`, `text` (text or Markdown of the document), `total_pages` (source count before selection), `page_errors`, `num_pages` (parsed pages), `get_page(n)` (1-indexed, `None` if not parsed) |
| `ParsedPage` | `page_num`, `width`, `height`, `text`, `markdown`, `text_items`, `page_label` |
| `TextItem` | `text`, `x`, `y`, `width`, `height`, `font_name`, `font_size`, `confidence`, `words` (with `emit_word_boxes=True`) |
| `PageError` | `page_number`, `message` |

## Native CLI JSON

The CLI JSON differs from the Python objects:

- the page key is `page`, not `page_num`,
- there is no top-level `text`,
- `total_pages` counts source pages,
- `confidence` is 1.0 for native text.

## Main constructor options

| Option | Default | Use |
|---|---|---|
| `output_format` | `"json"` | `"json"`, `"text"`, `"markdown"` |
| `ocr_enabled` | `True` | Turn off for born-digital PDFs |
| `ocr_language` | `"eng"` | Tesseract language code |
| `tessdata_path` | `None` | Folder with language files for offline use |
| `ocr_server_url` | `None` | External HTTP OCR. Sends page images out. |
| `max_pages` | `1000` | Raise it for long files and check `total_pages` |
| `target_pages` | `None` | For example `"1-5,10"` |
| `dpi` | `150` | Higher is better for OCR and slower |
| `num_workers` | CPU count minus 1 | OCR parallelism only |
| `password` | `None` | Encrypted PDFs |
| `continue_on_page_error` | `False` | Return partial results with `page_errors` |
| `extract_blocks` | `False` | Reading-order layout blocks with boxes |
| `emit_word_boxes` | `False` | Word-level boxes |
| `keep_headers_footers` | `False` | Keep repeated headers and footers in Markdown |
| `extract_images`, `image_output_dir` | `False`, `None` | Save embedded images |
| `pool_size`, `parse_timeout` | `None` | Subprocess pool with a hard timeout per document |

## Batch parsing

`lit batch-parse INPUT OUTPUT --format json --recursive --extension .pdf` parses a folder. OCR workers parallelize OCR only, not the PDF parse itself. For process-level parallelism in Python, set `pool_size` and use a timeout so that one bad file cannot block the batch.

For each file, record source path, total pages, parsed pages, page errors and output size in a manifest.

## Choosing a parser

| Need | Tool |
|---|---|
| Boxes, page numbers, screenshots, local OCR | LiteParse |
| Markdown from HTML, EPUB, Office, CSV without layout | MarkItDown |
| Merge, split, rotate or fill PDF forms | pypdf |
| Dense tables, handwriting, hard scans where local tools fail | A cloud parser such as LlamaParse, after the user approves sending the documents |
