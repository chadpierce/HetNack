# Working on HetNack

HetNack is a NetHack fork that removes annoyances and adds quality-of-life
features. Its integration branch is `NetHack-5.0`. Use feature branches for fork development. The [README](README)
covers checkout, the fork deploy key, and the feature workflow.

Keep all Git and GitHub operations within `chadpierce/HetNack`. Use `origin`
for fetches and pushes. The inherited NetHack documentation describes the
original project's contribution process. Direct HetNack work to this fork.

For official updates, use the [sync-nethack skill](.claude/skills/sync-nethack/SKILL.md).
Chad reviews major incoming features before merge. Identify fork-specific
behavior from Git history, check how the incoming changes interact with it,
and agree on any change to that behavior with Chad before integration.
