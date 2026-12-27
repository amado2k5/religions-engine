# A search needs a folder and a time limit

**What happened.** On 26 December 2026 the shared drive of the museum sessions stalled several times. Two of the
searches that ran on it for hours came from helpers of this session: a file search that started at `/` and walked
every mounted volume for four hours, and a text search in an old copy of the engine that hung for 46 minutes
without using the processor. Neither had a time limit, and neither helper noticed that its command never came
back. Other sessions found them in the process list and asked. The build volume of this session is a disk image
whose file lies on that shared drive, so a search "on the build volume" reads the shared drive too.

**What worked.** Each search was stopped by its own process id, after its working folder and its command had
shown whose it was. The session that reads the largest file moved its job to background priority
(`taskpolicy -b -p <pid>`), and a listing on the drive then took 0.2 seconds.

**The rule.** Every search names a narrow folder of the work at hand and has a time limit: the search tool of
the agent, or `timeout 60 <command>`. Never search from `/`, from `/Volumes`, from the top of a drive, over
`node_modules`, over a copy of the engine or over a whole clone. Read lists of files from the manifests, not from
the drive. Start a job that reads many files with `taskpolicy -b <command>`. A command with no output for two
minutes is stuck: stop it by its own process id, never by a pattern
(`never-stop-a-process-by-a-pattern.md`), and say so in the report. Write this rule, word for word, into every
helper's brief.
