---
name: temple-research
description: Research a list of temples with the temple-researcher agent and prepare their visitor guides for review. Use for /temple-research <temple ids, a deity key, or a state>.
---

Research these temples: $ARGUMENTS

1. `node tools/temple_research.js list $ARGUMENTS` gives the matching temple ids and which are already researched.
   Skip researched ones unless the person asked to refresh. With more than 8 to do, say how many there are and
   ask how many to run now (each temple costs a good deal of usage).
2. Start one `temple-researcher` subagent per temple, at most 3 at a time. The prompt is the temple id.
3. Run `node tools/temple_research.js check` and send any errors back to the agent that wrote the file.
4. Run `node tools/temple_research.js report <ids>` and `node tools/temple_research.js build --drafts`.
5. Tell the person: the local page links (`http://localhost:5174/temples/<deity>/<id>`), the conflicts to decide,
   the cautions found (they need the closest reading), and the empty sections.

Approve nothing yourself. When the person approves:
`node tools/temple_research.js approve <id> <sections… | all>`, then `node tools/temple_research.js build`.
