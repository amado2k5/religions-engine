# A corrected line needs a later time

**In one line:** the importer takes the latest manifest line of a path, so a correction that keeps the old
`timestamp_utc` changes nothing; count what is in force after every correction.

On 26 December 2026 the ground work corrected the licence of 6,208 lines for Turkey, Iraq and Syria and kept each
line's time of download as its time. At an equal time the reader keeps the line it met first, which was the old
one. Nothing failed: the old licences simply stayed in force. A contract writer saw it because its counts by
licence class did not move. The ground work now writes the time of the correction into `timestamp_utc` and keeps
the time of the download in `fetched_utc`. The rule is in `docs/engineering/03-data-and-ingest.md`, section 3.
