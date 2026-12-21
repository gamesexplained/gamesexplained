#!/usr/bin/env python3
"""Record the model that actually worked on one step. See kit/writing/README.md.

Pass IDs reported for this invocation. No discovery from the checkout,
environment, previous steps, model catalogue or requested profile.
"""
import argparse
import json
import re
from pathlib import Path

import models

KIT = Path(__file__).resolve().parents[1]
WRITING = "70-minisite"
PROFILES = ("shared", "opus", "astra")
STEPS = sorted(p.name for p in (KIT / "skills/core").glob("*/") if (p / "SKILL.md").exists())
# A family name covers several models that differ in accuracy, so it is never recorded as an id.
FAMILY = re.compile(r"gpt-\d+(?:\.\d+)?|claude(?:-opus|-sonnet|-fable|-haiku)?")


def profile_for(model):
    """Only explicit family names select a profile. This never grants verification rights."""
    name = models.base(model).lower().rsplit("/", 1)[-1]
    if re.fullmatch(r"gpt-\d+(?:\.\d+)?-astra(?:-\d{4}-?\d{2}-?\d{2})?", name):
        return "astra"
    line = models.LINE_ID.fullmatch(name)
    if name == "claude-opus" or (line and line["line"] == "claude-opus"):
        return "opus"
    return "shared"


def refines(broad, detail):
    """A generic family label can be narrowed by an explicit ID from the same run."""
    if broad in ("unknown", detail):
        return True
    if re.fullmatch(r"gpt-\d+", broad):
        return detail.startswith((broad + ".", broad + "-"))
    if re.fullmatch(r"gpt-\d+\.\d+|claude(?:-opus|-sonnet|-fable)?", broad):
        return detail.startswith(broad + "-")
    # A snapshot may include its release date after the full model ID.
    return bool(re.fullmatch(re.escape(broad) + r"-\d{4}-?\d{2}-?\d{2}", detail))


def resolve(sources):
    """Retain the exact reported ID, including the provider and context suffix."""
    def name(value):
        return models.base(value).lower().rsplit("/", 1)[-1]

    # Prefer a run-specific harness report in a tie. A generic report never
    # displaces a more precise one, and two different variants need checking.
    for source in ("harness", "session", "confirmed"):
        if source in sources and all(refines(name(v), name(sources[source])) for v in sources.values()):
            return sources[source]
    raise ValueError("Conflicting model IDs. Check the actual invocation before recording this step.")


def record(game, step, sources, phase=None, profile=None):
    if step != WRITING and (phase or profile):
        raise ValueError("--phase and --profile apply only to the writer in 70-minisite")
    if step == WRITING and not phase:
        raise ValueError("Choose --phase draft or --phase edit for 70-minisite")
    model = resolve(sources)
    if FAMILY.fullmatch(models.base(model).lower().rsplit("/", 1)[-1]):
        raise ValueError(f"{model} names a family of models, not one model. Ask the contributor for "
                         "the exact id shown for this run and pass it with --confirmed, or record "
                         "--session unknown if nobody can tell.")
    row = dict(step=step, model=model, reported=sources)
    if step == WRITING:
        row.update(phase=phase, profile=profile or profile_for(model),
                   kit_version=(KIT / "VERSION").read_text().strip())
        if profile:
            row["override"] = True

    # Keep old free-text summaries and earlier contributors, including
    # unknowns. A handoff must never erase a model that needs checking.
    summary = game.get("model") or ""
    if model not in re.split(r"[,;]\s*", summary):
        game["model"] = ", ".join(filter(None, (summary, model)))
    steps = game.setdefault("step_models", {})
    ids = steps.setdefault(step, [])
    if isinstance(ids, str):
        ids = steps[step] = [ids]
    if model not in ids:
        ids.append(model)
    history = game.setdefault("model_records", [])
    if not history or history[-1] != row:
        history.append(row)
    return row


def last_profile(folder):
    """The profile of the latest writing record, so a reviewer joining later leaves the advice alone.

    A game with no writing record gets the Opus checks: every game made before writers were
    recorded was written and edited under them, and a later pass over it should still see them.
    """
    path = folder / "game.json"
    if path.exists():
        for row in reversed(json.loads(path.read_text(encoding="utf-8")).get("model_records", [])):
            if row.get("step") == WRITING:
                profile = row.get("profile")
                return profile if profile in PROFILES else "shared"
    return "opus"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path, help="game folder containing game.json")
    parser.add_argument("step", choices=STEPS)
    parser.add_argument("--session", help="model ID stated in the session, or unknown")
    parser.add_argument("--harness", help="actual model ID the harness reports for this invocation")
    parser.add_argument("--confirmed", help="ID the contributor confirmed for an unnamed or generic model")
    parser.add_argument("--phase", choices=("draft", "edit"))
    parser.add_argument("--profile", choices=PROFILES, help="trial override for this writing pass only")
    args = parser.parse_args(argv)
    sources = {k: v.strip() for k, v in vars(args).items()
               if k in ("session", "harness", "confirmed") and v is not None}
    if not sources or any(not v or re.search(r"[\s,;]", v) for v in sources.values()):
        parser.error("Supply individual model IDs, or --session unknown when none is available")
    path = args.game / "game.json"
    try:
        raw = path.read_text(encoding="utf-8")
        game = json.loads(raw)
        row = record(game, args.step, sources, args.phase, args.profile)
        indent = re.search(r'\n([ \t]+)"', raw)
        updated = json.dumps(game, indent=indent[1] if indent else 2, ensure_ascii=False) + "\n"
        if raw != updated:
            tmp = path.with_suffix(".json.tmp")
            tmp.write_text(updated, encoding="utf-8")
            tmp.replace(path)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(f"{args.step}: {row['model']}")
    if models.base(row["model"]) == "unknown":
        print("The model is unknown. Say in the pull request that it could not be checked.")
    if args.step == WRITING:
        profile = row["profile"]
        print(f"{args.phase} profile: {profile}. Read kit/style.md")
        if profile != "shared":
            print(f"Also read kit/writing/{profile}.md")


if __name__ == "__main__":
    main()
