"""Exercise model provenance, writing handoffs and the resulting copy checks."""
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
import io
import json
import tempfile
import unittest
from unittest.mock import patch

import copy_lint
import models
import record_model as recorder


class ModelReports(unittest.TestCase):
    def test_more_specific_report_wins_with_provider_and_context(self):
        for source in ("harness", "confirmed"):
            specific = "openai/gpt-6.3-astra[200k]"
            reports = {"session": "gpt-6", source: specific}
            self.assertEqual(recorder.resolve(reports), specific)
        self.assertEqual(recorder.resolve({"session": "gpt-6-astra", "harness": "gpt-6"}), "gpt-6-astra")
        self.assertEqual(recorder.resolve({"session": "gpt-6", "harness": "gpt-6.3"}), "gpt-6.3")
        snap = "claude-opus-5-5-20261010"
        self.assertEqual(recorder.resolve({"session": "claude-opus-5-5", "harness": snap}), snap)
        self.assertEqual(recorder.resolve({"session": "unknown", "confirmed": "gpt-6-sol"}), "gpt-6-sol")

    def test_profiles_use_named_family_independently_of_proven_status(self):
        examples = {
            "astra": ["gpt-6-astra", "openai/gpt-6.3-astra[200k]", "gpt-6-astra-2026-10-01"],
            "opus": ["claude-opus-5-5", "anthropic/claude-opus-5.5[1m]", "claude-opus-4-1-20250101"],
            "shared": ["gpt-6", "unknown", "openai/gpt-6.1-sol", "claude", "claude-sonnet-5-5",
                       "claude-fable-5-1", "fake-claude-opus-5-5", "gpt-6-astra-extra", "claude-opus-other-5"],
        }
        for profile, names in examples.items():
            for name in names:
                with self.subTest(name=name):
                    self.assertEqual(recorder.profile_for(name), profile)

    def test_family_names_are_not_recorded(self):
        for family in ("gpt-6", "openai/gpt-6.3", "claude", "claude-opus", "claude-sonnet[1m]"):
            with self.subTest(family=family), self.assertRaises(ValueError):
                recorder.record({}, "50-coverage", {"session": family})
        game = {}
        recorder.record(game, "50-coverage", {"session": "gpt-6", "confirmed": "gpt-6.3-astra"})
        recorder.record(game, "60-verify", {"session": "unknown"})
        self.assertEqual(game["step_models"], {"50-coverage": ["gpt-6.3-astra"], "60-verify": ["unknown"]})

    def test_conflicts_rejected(self):
        for a, b in [("gpt-6", "gpt-60-astra"), ("gpt-6-sol", "gpt-6-astra"),
                     ("gpt-6.1", "gpt-6.3-astra"), ("claude-opus-5-5", "claude-opus-5-6")]:
            with self.assertRaises(ValueError):
                recorder.resolve({"session": a, "harness": b})

    @patch.object(models, "lines", return_value={})
    def test_advice_never_changes_listing_trust(self, _lines):
        game = {"tier": "silver", "kit_version": "1.0.0", "model": "unknown"}
        for step in models.PROVING_STEPS:
            recorder.record(game, step, {"session": "unknown"})
        before = models.awaits_check(game, set())
        self.assertTrue(before)
        row = recorder.record(game, "70-minisite", {"session": "gpt-6.1-sol"}, "draft", "astra")
        self.assertTrue(row["override"])
        self.assertEqual(row["model"], "gpt-6.1-sol")
        self.assertEqual(game["step_models"]["70-minisite"], ["gpt-6.1-sol"])
        self.assertEqual(models.awaits_check(game, set()), before)
        self.assertEqual(game["model"], "unknown, gpt-6.1-sol")
        with self.assertRaises(ValueError):
            recorder.record(game, "50-coverage", {"session": "unknown"}, profile="opus")


class Workflow(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.game = Path(tmp.name)
        self.path = self.game / "game.json"
        self.path.write_text(json.dumps({"step_models": {"50-coverage": "legacy"}, "title": "Café"}))
        (self.game / "index.html").write_text("<p>It’s elegant. <code>pick_up</code> plays a beep.</p>")

    def capture(self, command, *args):
        out = io.StringIO()
        with redirect_stdout(out):
            command([str(self.game), *args])
        return out.getvalue()

    def log(self, *args):
        return self.capture(recorder.main, *args)

    def lint(self, *args):
        return self.capture(copy_lint.main, *args)

    def test_handoff_only_latest_writer_steers_lint(self):
        self.assertIn("Copy profile: opus", self.lint())
        self.log("50-coverage", "--session", "gpt-6", "--confirmed", "gpt-6.1-sol")
        draft = ("70-minisite", "--phase", "draft", "--session", "gpt-6",
                 "--harness", "openai/gpt-6-astra")
        self.assertIn("kit/writing/astra.md", self.log(*draft))
        self.log(*draft)
        self.log("75-review", "--session", "claude-opus-5-5")
        self.assertIn("routine-first", self.lint())
        self.assertNotIn("hype", self.lint())
        self.assertIn("kit/writing/opus.md", self.log("70-minisite", "--phase", "edit",
                                                     "--session", "claude-opus-5-5[1m]"))
        self.assertIn("hype", self.lint())
        self.assertNotIn("routine-first", self.lint())
        game = json.loads(self.path.read_text())
        self.assertEqual(game["title"], "Café")
        self.assertEqual(game["step_models"]["50-coverage"], ["legacy", "gpt-6.1-sol"])
        self.assertEqual(game["step_models"]["70-minisite"], ["openai/gpt-6-astra", "claude-opus-5-5[1m]"])
        self.assertEqual(len(game["model_records"]), 4)
        self.assertEqual(game["model_records"][1]["reported"]["session"], "gpt-6")
        self.assertIn("kit_version", game["model_records"][1])

    def test_control_and_diagnostic_overrides(self):
        args = ("70-minisite", "--phase", "draft", "--session", "gpt-6-astra")
        self.log(*args, "--profile", "shared")
        self.assertNotIn("routine-first", self.lint())
        self.assertIn("hype", self.lint("--profile", "opus"))
        self.assertIn("shared", self.lint())
        self.log(*args)
        self.assertIn("routine-first", self.lint())

    def test_bad_input_leaves_file_alone(self):
        before = self.path.read_bytes()
        for args in [(), ("--session", "gpt-6"), ("--session", "gpt-6", "--harness", "claude-opus-5-5"),
                     ("--session", "two IDs"), ("--profile", "opus", "--session", "unknown")]:
            with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                self.log("60-verify", *args)
        self.assertEqual(self.path.read_bytes(), before)

    def test_astra_only_flags_prose_opening_with_an_identifier(self):
        html = """<p>A sound. <a href="#"><code>play_sound</code></a> does it.</p>
          <blockquote><code>play_sound</code> again.</blockquote>
          <p data-copy-lint="off"><code>play_sound</code> again.</p>
          <p>The routine <code>play_sound</code> plays. <kbd>press_key</kbd> jumps.</p>
          <h2><code>play_sound</code></h2><script>play_sound()</script>"""
        self.assertEqual(copy_lint.lint_text(html, "astra"), [(1, "routine-first", "[code:play_sound] does it.")])
        self.assertEqual(copy_lint.lint_text(html, "shared"), [])


if __name__ == "__main__":
    unittest.main()
