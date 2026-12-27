# Where this engine comes from

Copied once from `amado2k5/museum-engine`, tag `v0.1.3`, commit `778cf94`, on 27 December 2026 (PLAN.md, decision 26: "Use a copy").
After the copy nothing here reads or calls that repository, and we change nothing in it.

**What the copying commit holds:** every file of the tag, byte for byte, in its own place, except these:

| What | Where it went | Why |
|---|---|---|
| `docs/`, `README.md` | `docs/upstream/` | we have documents of our own under the same names. A comment in the code that names `docs/decisions.md, E…` means `docs/upstream/decisions.md` |
| `.github/workflows/` | `docs/upstream/workflows/`, where GitHub does not run them | they deploy the countries' museums |
| one line each of `docs/upstream/decisions.md` and `docs/upstream/engineering/08-editorial-method.md` | reworded | they name a banned group, or words like one |

**Names of banned groups.** The founder decided on 27 December 2026: "Allow in filter only". They stand in `tools/safety/blocked.ts` and `tests/safety.test.ts`
and nowhere else. `tests/flags.test.ts` holds an Egyptian goddess, a false alarm. `tests/religions/names-in-filter.test.ts` holds this rule.

## Later changes there, and what we did

Looked at before each release of ours, and at least once a month (`framework.md`, section 5). An open change to the hard block, the picture rules, the licences, the
deploy guard or the Worker stops our next deploy. If we find a fault that the countries have too, we tell `ground-work` by mail.

| Version there | Looked at | Change | Answer |
|---|---|---|---|
| v0.1.3 | 27 Dec 2026 | the copy itself | taken |
