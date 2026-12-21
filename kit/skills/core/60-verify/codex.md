# A checker on another provider's model

Read this when the contributor named a model from another provider for
the checker (`kit/START.md`). Reach it through that provider's
command-line tool, signed in with the contributor's own subscription: no
API key is needed. In a hosted container the tool and the sign-in last
as long as the container, and a new container signs in again.

## Codex in a Claude Code container

1. **Install it.** It is OpenAI's Codex CLI, open source under
   Apache-2.0, from npm: `npm i -g @openai/codex`. On the contributor's
   own computer, use the Codex they have signed in already; installing
   one there follows "The footprint principle" in `kit/INSTALL.md`.
2. **Sign in.** Start `codex login --device-auth` in the background: it
   prints a web address and a one-time code, then waits. Give the
   contributor each in a code block of its own, so they can copy it; the
   code lasts 15 minutes. If the page refuses it, they turn on device
   code sign-in for Codex in their ChatGPT security settings, and you
   start the login again. `codex login status` says when it has gone
   through. The sign-in is saved in `~/.codex/auth.json`, the
   contributor's credential: never print, copy or commit it.
3. **Run each checker** with its brief on standard input:

   ```
   codex exec --ephemeral -s workspace-write -C <clone> -m <model id> \
     -c model_reasoning_effort=<level> --json -o <reply file> - < <brief>
   ```

   `-m` requests the model. Confirm what actually ran for the step's
   `models` (`kit/writing/README.md`), including any fallback.
   `codex debug models` lists the ids and efforts the account has. Set
   the effort too, since the default model's default can be low. An
   unknown level fails with the list the server accepts.
   When the contributor named Codex and no model or effort, do not ask:
   take the strongest model the account lists that
   `python3 kit/scripts/models.py` shows as proven, at `medium`. If the
   plan's usage runs down before the checkers finish, go on with the
   next proven model down, and record both ids.
   `workspace-write` lets the checker write its verdicts in the clone,
   and `-o` keeps its last reply. A prompt given as an argument needs
   `</dev/null` after it, because `codex exec` also reads standard input
   when that is not a terminal. Outside a git repository it needs
   `--skip-git-repo-check`.
