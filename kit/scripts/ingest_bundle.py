#!/usr/bin/env python3
"""Ingest git bundles from a Google Drive inbox folder into GitHub PRs.

Filename & sidecar conventions:
  - Upload a ``<stem>.bundle`` file to the Drive ``inbox/`` folder.
  - Optionally upload a matching ``<stem>.json`` sidecar containing any subset of:
      {
        "branch": "game/spectrum/nodes-of-yesod",
        "title": "Optional PR title",
        "body": "Optional PR body (markdown)"
      }
  - If the sidecar omits ``branch`` (or no sidecar is present), the branch name
    is derived from ``<stem>`` by:
      1. Stripping one trailing suffix matching ``__fix-<id>`` or a numeric /
         ISO-compact timestamp (``__YYYYMMDD[T]HHMM[SS][Z]`` or ``__<10-14 digits>``).
      2. Converting remaining ``__`` sequences to ``/``.
    Examples:
      ``game__spectrum__nodes-of-yesod.bundle``        -> ``game/spectrum/nodes-of-yesod``
      ``game__spectrum__nodes-of-yesod__fix-1.bundle`` -> ``game/spectrum/nodes-of-yesod``
      ``kit__drive-bundle-ingest__20261229T184300Z.bundle`` -> ``kit/drive-bundle-ingest``
  - Target branches must match ``^(game|kit|site)/[a-z0-9._/-]+$`` and may never
    target ``main``, ``master``, or contain ``..``, ``//``, or a trailing ``/``.
  - Pushes are strictly fast-forward (no force-push).
  - Processed bundles (and matching sidecars) are moved to ``processed/`` on
    success or ``failed/`` on error.
"""

from __future__ import annotations

import io
import json
import os
import re
import subprocess
import sys
import tempfile
import traceback
from pathlib import Path
from typing import Any

BRANCH_RE = re.compile(r"^(game|kit|site)/[a-z0-9._/-]+$")
PROTECTED_BRANCHES = {"main", "master"}
SUFFIX_RE = re.compile(
    r"__(?:fix-[a-z0-9-]+|\d{8}[T-]?\d{4,6}Z?|\d{10,14})$",
    re.IGNORECASE,
)
DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive"]
INCOMING_REF = "refs/heads/_incoming"


def run(cmd: list[str], *, check: bool = True) -> subprocess.CompletedProcess[str]:
    print(f"+ {' '.join(cmd)}", flush=True)
    proc = subprocess.run(cmd, text=True, capture_output=True)
    if proc.stdout.strip():
        print(proc.stdout.strip(), flush=True)
    if proc.stderr.strip():
        print(proc.stderr.strip(), file=sys.stderr, flush=True)
    if check and proc.returncode != 0:
        raise RuntimeError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\n"
            f"stderr: {proc.stderr.strip()}"
        )
    return proc


def derive_branch_from_filename(filename: str) -> str:
    if not filename.endswith(".bundle"):
        raise ValueError(f"Expected .bundle file, got: {filename!r}")
    stem = filename[: -len(".bundle")]
    stem = SUFFIX_RE.sub("", stem)
    return stem.replace("__", "/")


def validate_branch(branch: str) -> str:
    branch = branch.strip()
    if branch in PROTECTED_BRANCHES:
        raise ValueError(f"Refusing to push to protected branch: {branch!r}")
    if ".." in branch or "//" in branch or branch.endswith("/"):
        raise ValueError(f"Invalid branch path segments: {branch!r}")
    if not BRANCH_RE.match(branch):
        raise ValueError(
            f"Branch {branch!r} does not match required pattern {BRANCH_RE.pattern}"
        )
    return branch


def build_drive_service(sa_json: str) -> Any:
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    info = json.loads(sa_json)
    creds = service_account.Credentials.from_service_account_info(
        info, scopes=DRIVE_SCOPES
    )
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def list_folder_files(service: Any, folder_id: str) -> list[dict[str, Any]]:
    files: list[dict[str, Any]] = []
    page_token: str | None = None
    query = f"'{folder_id}' in parents and trashed = false"
    while True:
        resp = (
            service.files()
            .list(
                q=query,
                orderBy="createdTime asc",
                fields="nextPageToken, files(id, name, mimeType, parents, createdTime)",
                pageSize=100,
                pageToken=page_token,
                supportsAllDrives=True,
                includeItemsFromAllDrives=True,
            )
            .execute()
        )
        files.extend(resp.get("files", []))
        page_token = resp.get("nextPageToken")
        if not page_token:
            break
    return files


def download_file(service: Any, file_id: str, dest_path: Path) -> None:
    from googleapiclient.http import MediaIoBaseDownload

    request = service.files().get_media(fileId=file_id, supportsAllDrives=True)
    with dest_path.open("wb") as fh:
        downloader = MediaIoBaseDownload(fh, request)
        done = False
        while not done:
            _, done = downloader.next_chunk()


def download_json(service: Any, file_id: str) -> dict[str, Any]:
    from googleapiclient.http import MediaIoBaseDownload

    request = service.files().get_media(fileId=file_id, supportsAllDrives=True)
    buf = io.BytesIO()
    downloader = MediaIoBaseDownload(buf, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    data = json.loads(buf.getvalue().decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Sidecar JSON must be a JSON object")
    return data


def move_file(service: Any, file_meta: dict[str, Any], dest_folder_id: str) -> None:
    file_id = file_meta["id"]
    parents = file_meta.get("parents") or []
    remove_parents = ",".join(parents)
    kwargs: dict[str, Any] = {
        "fileId": file_id,
        "addParents": dest_folder_id,
        "fields": "id, parents",
        "supportsAllDrives": True,
    }
    if remove_parents:
        kwargs["removeParents"] = remove_parents
    service.files().update(**kwargs).execute()
    print(f"Moved {file_meta['name']} ({file_id}) -> {dest_folder_id}", flush=True)


def ensure_pr(
    branch: str,
    base_branch: str,
    bundle_name: str,
    title: str | None,
    body: str | None,
) -> str:
    proc = run(
        [
            "gh",
            "pr",
            "list",
            "--head",
            branch,
            "--state",
            "open",
            "--json",
            "number,url",
        ]
    )
    existing = json.loads(proc.stdout or "[]")
    if existing:
        url = existing[0]["url"]
        print(f"Open PR already exists for {branch}: {url}", flush=True)
        return url

    if not title:
        subj = run(["git", "log", "-1", "--format=%s", INCOMING_REF]).stdout.strip()
        title = subj or branch

    if not body:
        commit_body = run(
            ["git", "log", "-1", "--format=%b", INCOMING_REF]
        ).stdout.strip()
        parts = [f"Ingested from Google Drive bundle `{bundle_name}`."]
        if commit_body:
            parts.append(commit_body)
        body = "\n\n".join(parts)

    create_proc = run(
        [
            "gh",
            "pr",
            "create",
            "--base",
            base_branch,
            "--head",
            branch,
            "--title",
            title,
            "--body",
            body,
        ]
    )
    return create_proc.stdout.strip()


def process_bundle(
    service: Any,
    bundle_meta: dict[str, Any],
    sidecar_meta: dict[str, Any] | None,
    base_branch: str,
) -> None:
    bundle_name = bundle_meta["name"]
    sidecar: dict[str, Any] = {}
    if sidecar_meta is not None:
        sidecar = download_json(service, sidecar_meta["id"])
        print(f"Loaded sidecar {sidecar_meta['name']}: keys={sorted(sidecar.keys())}")

    raw_branch = sidecar.get("branch")
    if isinstance(raw_branch, str) and raw_branch.strip():
        branch = validate_branch(raw_branch)
    else:
        branch = validate_branch(derive_branch_from_filename(bundle_name))

    title = sidecar.get("title") if isinstance(sidecar.get("title"), str) else None
    body = sidecar.get("body") if isinstance(sidecar.get("body"), str) else None

    print(f"Processing {bundle_name} -> branch {branch}", flush=True)

    with tempfile.TemporaryDirectory() as tmpdir:
        bundle_path = Path(tmpdir) / bundle_name
        download_file(service, bundle_meta["id"], bundle_path)

        run(["git", "bundle", "verify", str(bundle_path)])

        # Clean up any leftover ephemeral local ref before fetching.
        run(["git", "update-ref", "-d", INCOMING_REF], check=False)
        try:
            run(["git", "fetch", str(bundle_path), f"HEAD:{INCOMING_REF}"])
            # Strictly fast-forward push (no --force, no '+' prefix).
            run(["git", "push", "origin", f"{INCOMING_REF}:refs/heads/{branch}"])
            pr_url = ensure_pr(branch, base_branch, bundle_name, title, body)
            print(f"Successfully ingested {bundle_name} -> {branch} ({pr_url})")
        finally:
            run(["git", "update-ref", "-d", INCOMING_REF], check=False)


def main() -> int:
    sa_json = os.environ.get("GDRIVE_BUNDLE_SA_JSON", "").strip()
    if not sa_json:
        print(
            "::notice::GDRIVE_BUNDLE_SA_JSON is not set; skipping bundle ingestion.",
            flush=True,
        )
        return 0

    inbox_id = os.environ["GDRIVE_INBOX_FOLDER_ID"].strip()
    processed_id = os.environ["GDRIVE_PROCESSED_FOLDER_ID"].strip()
    failed_id = os.environ["GDRIVE_FAILED_FOLDER_ID"].strip()
    base_branch = os.environ.get("BASE_BRANCH", "main").strip() or "main"

    service = build_drive_service(sa_json)
    entries = list_folder_files(service, inbox_id)
    by_name = {f["name"]: f for f in entries}
    bundles = [f for f in entries if f["name"].endswith(".bundle")]

    if not bundles:
        print("No .bundle files found in Drive inbox.", flush=True)
        return 0

    print(f"Found {len(bundles)} bundle(s) in inbox.", flush=True)
    failures = 0

    for bundle_meta in bundles:
        name = bundle_meta["name"]
        stem = name[: -len(".bundle")]
        sidecar_meta = by_name.get(f"{stem}.json")
        try:
            process_bundle(service, bundle_meta, sidecar_meta, base_branch)
        except Exception as exc:
            failures += 1
            print(f"::error::Failed to ingest {name}: {exc}", file=sys.stderr, flush=True)
            traceback.print_exc()
            move_file(service, bundle_meta, failed_id)
            if sidecar_meta is not None:
                move_file(service, sidecar_meta, failed_id)
        else:
            move_file(service, bundle_meta, processed_id)
            if sidecar_meta is not None:
                move_file(service, sidecar_meta, processed_id)

    if failures:
        print(f"Completed with {failures} failure(s).", file=sys.stderr, flush=True)
        return 1

    print(f"Successfully processed all {len(bundles)} bundle(s).", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
