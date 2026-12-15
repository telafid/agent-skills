"""Paths of the skill and of the central study folder. Standard library only (Python 3.9).

The central folder is ~/.visual-learning, or $VL_HOME if the variable exists.
It is outside every git repository, so nothing in it goes into a commit.
"""
import os
import re

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(SKILL, "lib")
LEXICON = os.path.join(SKILL, "scripts", "lexicon")
HOME = os.path.abspath(os.path.expanduser(os.environ.get("VL_HOME", "~/.visual-learning")))
STUDIES = os.path.join(HOME, "studies")


def study(slug):
    if not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", slug):
        raise SystemExit('The study name must be kebab-case without accents: "%s"' % slug)
    return os.path.join(STUDIES, slug)


def phase(slug, n):
    return os.path.join(study(slug), "phases", "phase-%d" % int(n))


# ---------- Validation helpers for the server (they raise ValueError, never exit) ----------
SLUG_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
PHASE_RE = re.compile(r"^[1-9][0-9]{0,3}$")


def is_slug(slug):
    """True when the text is a kebab-case study slug of at most 80 characters."""
    return isinstance(slug, str) and len(slug) <= 80 and bool(SLUG_RE.match(slug))


def phase_number(text):
    """The phase number as an int. Accepts only digits 1 to 9999, no sign, no spaces."""
    if isinstance(text, int) and not isinstance(text, bool) and 1 <= text <= 9999:
        return text
    if not isinstance(text, str) or not PHASE_RE.match(text):
        raise ValueError("The phase number must be a positive integer")
    return int(text)


def studies_root():
    """The studies folder, read from the environment at call time, with symlinks resolved."""
    home = os.path.abspath(os.path.expanduser(os.environ.get("VL_HOME", "~/.visual-learning")))
    return os.path.realpath(os.path.join(home, "studies"))


def study_dir(slug):
    """The folder of a study. Raises ValueError for a bad slug or a path outside the studies folder."""
    if not is_slug(slug):
        raise ValueError("The study name must be kebab-case without accents")
    root = studies_root()
    folder = os.path.realpath(os.path.join(root, slug))
    if os.path.dirname(folder) != root:
        raise ValueError("The study path is outside the studies folder")
    return folder


def study_file(slug, *parts):
    """A file inside a study folder. Raises ValueError when the resolved path leaves the folder."""
    folder = study_dir(slug)
    target = os.path.realpath(os.path.join(folder, *parts))
    if os.path.commonpath([folder, target]) != folder or target == folder:
        raise ValueError("The path is outside the study folder")
    return target
