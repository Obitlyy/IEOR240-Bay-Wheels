"""Restore the exact source snapshot's nested files from the Git-tracked archive parts."""

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import tarfile
import tempfile


ROOT = Path(__file__).resolve().parent


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def matches(path, entry):
    return path.is_file() and path.stat().st_size == entry["bytes"] and digest(path) == entry["sha256"]


def restore(check_only):
    manifest = json.loads((ROOT / "project_manifest.json").read_text(encoding="utf-8"))
    expected = {entry["path"]: entry for entry in manifest["archived_files"]}
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        archive = work / "snapshot.tar.gz"
        with archive.open("wb") as output:
            for entry in manifest["archive_parts"]:
                source = ROOT / entry["path"]
                if not matches(source, entry):
                    raise ValueError(f"Missing or corrupt archive part: {source.name}")
                with source.open("rb") as stream:
                    shutil.copyfileobj(stream, output)
        if digest(archive) != manifest["archive_sha256"]:
            raise ValueError("Assembled archive failed SHA-256 verification")

        staged = work / "staged"
        seen = set()
        with tarfile.open(archive, "r:gz") as payload:
            for member in payload:
                path = PurePosixPath(member.name)
                if (not member.isfile() or path.is_absolute() or ".." in path.parts
                        or member.name not in expected or member.name in seen):
                    raise ValueError(f"Unexpected archive member: {member.name}")
                output = staged.joinpath(*path.parts)
                output.parent.mkdir(parents=True, exist_ok=True)
                with payload.extractfile(member) as stream, output.open("wb") as file:
                    shutil.copyfileobj(stream, file)
                if not matches(output, expected[member.name]):
                    raise ValueError(f"Archived file failed verification: {member.name}")
                seen.add(member.name)
        if seen != expected.keys():
            raise ValueError("Archive is missing files listed in the manifest")

        if not check_only:
            for name, entry in expected.items():
                target = ROOT / name
                if not target.is_relative_to(ROOT) or not target.resolve().is_relative_to(ROOT):
                    raise ValueError(f"Destination outside the project: {name}")
                if target.exists() and not matches(target, entry):
                    raise FileExistsError(f"Keeping different local file: {name}")
            for name in expected:
                target = ROOT / name
                if not target.exists():
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with (staged / name).open("rb") as source, target.open("xb") as output:
                        shutil.copyfileobj(source, output)

    action = "Verified" if check_only else "Verified and restored"
    print(f"{action} {len(expected)} files across {len(manifest['archive_parts'])} archive parts.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the archive without restoring files")
    restore(parser.parse_args().check)
