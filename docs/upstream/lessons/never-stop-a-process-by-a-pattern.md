# Never stop a process by a pattern

**In one line:** on a shared machine stop only the process whose id you started; a command that stops everything
matching a pattern (`pkill -f`, `killall`) can stop another session's work that looks the same.

On 26 December 2026 a helper ended its own measurement with a pattern that fits every Node script started in the
same way. Four sessions work on this machine. Their long jobs were still running afterwards, but a short command
of another session may have been stopped without anybody seeing it. Every brief now says: note the id of what you
start, and stop that id only.
