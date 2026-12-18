#!/usr/bin/env python3
"""Find the DOIs in a Markdown file, check that doi.org knows each one, and
read its Crossref record so a person can compare it with the reference.

A registered DOI says nothing about whether the paper supports the claim it is
cited for. DOIs from other agencies (DataCite for arXiv and Zenodo, for
example) are registered but have no Crossref record; those need a manual look.

Standard library only. Network access goes to doi.org and api.crossref.org.
Exit code: 0 when every DOI is registered, 1 otherwise or on a file error.
"""

import argparse
import http.client
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HANDLE_API = "https://doi.org/api/handles/"
CROSSREF_API = "https://api.crossref.org/works/"
AGENT = "literature-review-verify-citations/2.0"
TIMEOUT = 20
RETRY_CODES = {429, 500, 502, 503, 504}
MAX_WAIT = 60  # seconds; a longer Retry-After means "come back later"
PAUSE = 0.5  # between DOIs, keeps Crossref traffic at 2 requests per second or less
SCOPE = "DOI registration and Crossref metadata, not claim support or retraction screening"

DOI_IN_TEXT = re.compile(r'10\.\d{4,9}/[^\s<>"{}]+', re.I)
DOI_SHAPE = re.compile(r"10\.\d{4,9}/\S+")
DOI_PREFIX = re.compile(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", re.I)
NETWORK_ERRORS = (OSError, http.client.HTTPException)


def canonical(doi):
    """Lower-case DOI without a doi.org/ or doi: prefix, percent escapes decoded."""
    return urllib.parse.unquote(DOI_PREFIX.sub("", doi.strip())).lower()


def trim_candidate(raw):
    """Drop sentence punctuation and unmatched closing brackets from a match.

    Old DOIs can contain balanced parentheses, so a closer is only removed
    when it has no opener inside the candidate.
    """
    text = urllib.parse.unquote(raw).rstrip(".,;:")
    pairs = {")": "(", "]": "["}
    while text and text[-1] in pairs:
        closer = text[-1]
        if text.count(closer) <= text.count(pairs[closer]):
            break
        text = text[:-1].rstrip(".,;:")
    return text


def find_dois(text):
    """Unique DOIs in order of first appearance."""
    seen = {}
    for match in DOI_IN_TEXT.findall(text):
        seen.setdefault(canonical(trim_candidate(match)), None)
    return list(seen)


class Reply:
    """Status, headers and body of one HTTP response, error statuses included."""

    def __init__(self, status, headers, body):
        self.status = status
        self.headers = headers
        self.body = body

    def json(self):
        return json.loads(self.body)


def fetch(url):
    """GET url. HTTP error statuses are returned, not raised; network errors raise."""
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            return Reply(response.status, response.headers, response.read())
    except urllib.error.HTTPError as error:
        with error:
            return Reply(error.code, error.headers, error.read())


def fetch_with_retry(url, attempts=3):
    """GET with up to `attempts` tries on rate limits and server errors.

    Waits Retry-After seconds when the server sends a number, else 1, 2, 4...
    Gives up at once when the server asks for more than MAX_WAIT seconds.
    """
    for attempt in range(attempts):
        reply = fetch(url)
        if reply.status not in RETRY_CODES or attempt == attempts - 1:
            return reply
        try:
            wait = float(reply.headers.get("Retry-After", 2 ** attempt))
        except (TypeError, ValueError):
            wait = 2 ** attempt
        if wait > MAX_WAIT:
            return reply
        time.sleep(wait if wait > 0 else 0)
    return reply


def author_line(people):
    """'Family, Given; Family; Name' from Crossref author records."""
    names = []
    for person in people:
        if not isinstance(person, dict):
            continue
        family, given = person.get("family", ""), person.get("given", "")
        if family:
            names.append(f"{family}, {given}" if given else family)
        elif person.get("name"):
            names.append(person["name"])
    return "; ".join(names)


def publication_year(record):
    """Year from the first Crossref date field that has one, else ''."""
    for field in ("published-print", "published-online", "published", "issued"):
        parts = (record.get(field) or {}).get("date-parts") or []
        if parts and parts[0]:
            return str(parts[0][0])
    return ""


class Checker:
    def __init__(self, email=None):
        self.email = email

    def crossref(self, doi):
        """Crossref fields for one registered DOI, or why they are unavailable."""
        url = CROSSREF_API + urllib.parse.quote(doi, safe="/")
        if self.email:
            url += "?" + urllib.parse.urlencode({"mailto": self.email})
        try:
            reply = fetch_with_retry(url)
            if reply.status != 200:
                return {"metadata_status": "unavailable", "crossref_http_status": reply.status}
            record = reply.json().get("message")
            if not isinstance(record, dict) or canonical(record.get("DOI", "")) != doi:
                return {"metadata_status": "unavailable",
                        "error": "Crossref response DOI missing or mismatched"}

            def head(field):
                values = record.get(field) or []
                return values[0] if isinstance(values, list) and values else ""

            people = record.get("author") or []
            return {
                "metadata_status": "retrieved",
                "title": head("title"),
                "authors": author_line(people),
                "author": people,
                "year": publication_year(record),
                "journal": head("container-title"),
                "volume": record.get("volume", ""),
                "issue": record.get("issue", ""),
                "pages": record.get("page", ""),
                "doi": doi,
                "crossref_message": record,
            }
        except (*NETWORK_ERRORS, ValueError, AttributeError) as error:
            return {"metadata_status": "unavailable", "error": str(error)}

    def check(self, doi):
        """(registered, details). Unregistered covers missing and inconclusive."""
        doi = canonical(doi)
        if not DOI_SHAPE.fullmatch(doi):
            return False, {"doi": doi, "status": "invalid_syntax"}
        try:
            reply = fetch_with_retry(HANDLE_API + urllib.parse.quote(doi, safe="/"))
            payload = reply.json()
            if isinstance(payload, dict):
                code, handle = payload.get("responseCode"), payload.get("handle", "")
            else:
                code, handle = None, ""
            same_doi = isinstance(handle, str) and canonical(handle) == doi
            # Handle API code 100 means "handle not found"; 1 means found.
            if code == 100 and reply.status in (200, 404) and same_doi:
                return False, {"doi": doi, "status": "missing", "handle_response_code": code}
            if reply.status != 200 or code != 1 or not same_doi:
                return False, {"doi": doi, "status": "inconclusive",
                               "http_status": reply.status, "handle_response_code": code}
        except (*NETWORK_ERRORS, ValueError) as error:
            return False, {"doi": doi, "status": "inconclusive", "error": str(error)}
        details = self.crossref(doi)
        details.update(doi=doi, status="registered")
        return True, details

    def report_for(self, path):
        dois = find_dois(Path(path).read_text(encoding="utf-8"))
        report = {
            "total_dois": len(dois),
            "verified": [],
            "failed": [],
            "metadata_unavailable": [],
            "metadata": {},
            "errors": {},
            "missing": [],
            "inconclusive": [],
            "verification_scope": SCOPE,
        }
        for doi in dois:
            print(f"Checking DOI: {doi}")
            registered, details = self.check(doi)
            if registered:
                report["verified"].append(doi)
                report["metadata"][doi] = details
                if details.get("metadata_status") != "retrieved":
                    report["metadata_unavailable"].append(doi)
            else:
                report["failed"].append(doi)
                report["errors"][doi] = details
                kind = "missing" if details.get("status") == "missing" else "inconclusive"
                report[kind].append(doi)
            time.sleep(PAUSE)
        return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("markdown_file", type=Path, help="Markdown file to scan for DOIs")
    parser.add_argument("--email", help="contact address sent to Crossref (polite pool)")
    parser.add_argument("-o", "--output", type=Path,
                        help="where to write the JSON report (default: <input stem>_citation_report.json)")
    opts = parser.parse_args()
    source = opts.markdown_file
    target = opts.output or source.with_name(f"{source.stem}_citation_report.json")
    if target.resolve() == source.resolve():
        parser.error("report path must differ from the input file")
    try:
        report = Checker(email=opts.email).report_for(str(source))
        target.write_text(json.dumps(report, indent=2), encoding="utf-8")
    except (OSError, ValueError) as error:
        parser.exit(1, f"[FAIL] {error}\n")
    print(f"Registered: {len(report['verified'])}; unresolved: {len(report['failed'])}; "
          f"metadata unavailable: {len(report['metadata_unavailable'])}")
    print(f"[OK] Report: {target}")
    if not report["total_dois"]:
        print("[WARN] No DOIs found; review references manually.")
    raise SystemExit(1 if report["failed"] else 0)


if __name__ == "__main__":
    main()
