"""Check the branch diff and working tree against a contributor's assigned paths."""
import argparse
import os
import subprocess


def git_paths(*args):
    data = subprocess.check_output(["git", *args])
    return {os.fsdecode(path) for path in data.split(b"\0") if path}


def owner(path):
    if path.startswith("game/"):
        return "B"
    if path.startswith("platform/"):
        return "C"
    return "A"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("role", choices=["A", "B", "C"])
    parser.add_argument("base", help="Merge-base SHA or HEAD for local edits")
    parser.add_argument("--head", help="Compare committed PR changes from the merge base")
    args = parser.parse_args()
    # Represent renames as deletion plus addition to check both owners.
    comparison = f"{args.base}...{args.head}" if args.head else args.base
    changed = git_paths("diff", "--no-renames", "--name-only", "-z", comparison, "--")
    if not args.head:
        changed |= git_paths("ls-files", "--others", "--exclude-standard", "-z")
    rejected = sorted(path for path in changed if owner(path) != args.role)
    for path in rejected:
        print(f"Developer {owner(path)} owns {path!r}")
    return int(bool(rejected))


if __name__ == "__main__":
    raise SystemExit(main())
