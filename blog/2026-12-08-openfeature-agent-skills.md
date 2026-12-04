---
title: 'Building the OpenFeature Agent Skills'
description: 'How we built vendor-neutral Agent Skills that teach AI coding agents to use OpenFeature correctly, and what the evals taught us along the way.'
date: 2026-12-08
categories: ['OpenFeature', 'Feature Flags', 'AI']
tags: [ai, agents, skills, sdk, evals]
slug: 'openfeature-agent-skills'
authors: ['jonathannorris']
---

The [OpenFeature Agent Skills](https://github.com/open-feature/skills) repository is now public.
It holds ten [Agent Skills](https://agentskills.io/specification): a core `openfeature` skill and one for each of nine SDKs.
In our evals across 50 tasks in 10 languages, they raised the pass rate from 65% to 98% on Claude Sonnet and from 50% to 96% on Claude Haiku.

This post covers why we built them, how they're designed, and what running evals on every change taught us.

<!--truncate-->

## Why skills

AI coding agents are good at writing code that looks like OpenFeature code.
The problem is that the mistakes they make are quiet.
The code compiles, every flag returns its default value, and nothing reports an error.

The failures we saw most often:

- Evaluating flags before the provider is ready, so every evaluation returns the default.
- Setting per-request [evaluation context](/docs/reference/concepts/evaluation-context) on the global API in a server SDK, which leaks one user's context into another request.
- Storing per-evaluation state on a shared [hook](/docs/reference/concepts/hooks) instance.
- Not shutting down the API on exit, so providers never flush queued tracking events and telemetry.
- Stubbing the OpenFeature client in tests instead of using the in-memory provider.

None of these are hard once you know the specification.
Models just don't reliably know it, and the gap is widest on the smaller, cheaper models that agents increasingly use for routine work.

[@beeme1mr](https://github.com/beeme1mr) started the original skills as a personal project.
In September 2026, those early skills took Haiku from 31% to 77% on their first eval set.
That was enough to make this an official OpenFeature project, and in October we moved the skills into the [`open-feature/skills`](https://github.com/open-feature/skills) repository under a new `skills` workgroup.

## Design

### A core skill plus one per SDK

The `openfeature` core skill holds the concepts once: provider registration and domains, the context levels and merge order, evaluation and error handling, hooks, events, tracking, shutdown, client versus server SDKs, and testing.
Its `SKILL.md` opens with a short workflow (work out the paradigm, match the existing codebase, look for a provider skill) and then lists the behavior agents most often get wrong.
Depth lives in one reference file per topic, so an agent loads only what the task needs.

The SDK skills (`openfeature-js`, `openfeature-go`, `openfeature-java`, `openfeature-dotnet`, `openfeature-python`, `openfeature-ruby`, `openfeature-kotlin`, `openfeature-swift`, and `openfeature-dart`) hold language mechanics and known pitfalls only.
They refer to the core skill by name for concepts instead of restating them.

### Point at the docs instead of copying the API

Copied API surface goes stale the moment an SDK ships a release.
So the skills don't try to be API references.
For syntax and versions, they send agents to the SDK pages on openfeature.dev, which are generated from each SDK's README at a release tag and served as markdown through [`llms.txt`](https://openfeature.dev/llms.txt).
The skills only fetch when it pays off, for example when writing code against a version-sensitive API, so a conceptual question doesn't cost a page download.

### Vendor-neutral, with a hand-off to provider skills

Most applications use OpenFeature with a specific provider, and many vendors publish skills of their own.
When both are installed, an agent should get one consistent answer.
The split is simple: the provider skill owns everything up to the provider instance (packages, configuration, credentials, required context attributes), and the OpenFeature skills own everything after it (registration, context, evaluation, hooks, events, tracking, shutdown, testing).

[`docs/provider-skills.md`](https://github.com/open-feature/skills/blob/main/docs/provider-skills.md) describes that division for provider maintainers who want to build on these skills without restating them.
Managing flags in a flag management system and authoring providers are out of scope.

## Evals drove the content

Every change under `skills/` comes with eval results.
Each eval case is a prompt plus a list of objectively checkable expectations.
`bin/run-evals.py` runs every case in fresh headless sessions with the skills withheld and with them installed, has a second model grade the answers, and reports pass rate, tokens, and which skills actually triggered.
The with-skill arm has to load the skills on its own; nothing is injected into the prompt.
The rules are in [CONTRIBUTING.md](https://github.com/open-feature/skills/blob/main/CONTRIBUTING.md#eval-evidence).

The evals changed what went into the skills more than once.

**Frontier models gain less, but still gain.**
Our first three-model comparison, on the original 13 cases, had Haiku gaining 30 points, Sonnet going from 79% to 89%, and Opus from 90% to 96%.
Most of the smaller gain is because frontier models start closer to the top: Haiku and Sonnet closed about three quarters of their remaining headroom, and Opus about 60%.

**Triggering is measured, not assumed.**
That same run showed Sonnet never loading the JS skill for a React component testing prompt; it mocked its own `useFlag` hook instead of using `OpenFeatureTestProvider`.
The fix was in the skill's `description`, which is the trigger surface: we added the imports and identifiers that signal relevance and the plain-language phrasing ("feature flag").
In the full November run, skills triggered in 144 of 150 sessions on Haiku and 130 of 150 on Sonnet.

**Agents rarely open references.**
In those same runs, Haiku read a reference file in 3 of 150 with-skill sessions and Sonnet in 4, even with an explicit instruction to read one.
So `SKILL.md` carries the fix for each top failure mode inline, and the references hold depth.
A behavior-changing rule never lives only in a reference.

**Evals measure, but they don't fact-check.**
Partway through, we had agents check every claim in the skills against the specification and the SDK source.
They found 24 factual issues across the core, JS, and Go skills.
The two biggest: most SDKs skip the provider entirely while it's `NOT_READY`, and `after` hooks run in reverse order within a level, as the specification requires.
We also found that the JS SDK's `close()` doesn't reset API state ([js-sdk#1374](https://github.com/open-feature/js-sdk/issues/1374)), so tests need a different reset in JS than in the other SDKs.
Those went into [skills#8](https://github.com/open-feature/skills/pull/8) and [skills#9](https://github.com/open-feature/skills/pull/9).

**Some evals measure nothing.**
One early case passed 15 of 15 in both arms across three runs.
A case every arm passes can't show what a skill adds, so every case now needs at least one expectation the baseline fails.

**Three reps is a small sample.**
The same case scored 8 of 9 in one run and 3 of 9 in the next with nothing changed.
We read results at the suite level, run both a frontier and a small model, and add a third arm with the skills on `main` for any change to an existing skill, to catch regressions.

### The full suite

Once all ten skills were in, the full suite is 50 cases, three reps per arm:

| Model         | Without skills | With skills | Avg tokens (without / with) |
| ------------- | -------------: | ----------: | --------------------------: |
| Claude Haiku  |            50% |         96% |                   32k / 71k |
| Claude Sonnet |            65% |         98% |                   28k / 65k |

The biggest per-language gains came where models know the SDK least.
On Sonnet, the Dart evals went from 19% to 100%.

The skills cost roughly twice the tokens per session.
For a model that would otherwise ship code where every flag silently returns its default, that seemed like a good trade.

The skills aren't Claude-specific.
The eval harness also runs through [opencode](https://opencode.ai), and on an earlier 13-case run the skills lifted GPT-6 Luna from 42% to 86% and GPT-6 Astra from 67% to 92%.

## How it was built

Most of this was written with Claude Code, which fits a project about making agents better at OpenFeature.
Once the core skill and the eval harness were solid, the seven new SDK skills were each started in a separate agent session, working in parallel from the same contribution rules and checked with the same evals.
Each landed as its own PR with its own eval table.
I reviewed every skill against the SDK source before merging.

Running evals on every PR only works if they're cheap enough to run.
A full suite run took about 33 minutes per model at first.
Spacing out session launches let us raise parallelism from 6 to 16 workers, which brought it down to about 8.

## Installing the skills

Install the core `openfeature` skill and the skill for each SDK you use.
[skills.sh](https://skills.sh) works with most agents and prompts you for which agents and skills to install:

```bash
npx skills add https://github.com/open-feature/skills
```

In Claude Code, add the marketplace and install the skills you need:

```bash
/plugin marketplace add open-feature/skills
/plugin install openfeature@openfeature-skills
/plugin install openfeature-js@openfeature-skills
```

Codex and Pi have native install commands too, and Antigravity CLI and OpenCode work through skills.sh.
The [Agent Skills page](/docs/reference/other-technologies/agent-skills) has the commands for each, and every SDK page on this site now has an install box for that SDK's skill.

## Skills and the MCP server

The [OpenFeature MCP server](/docs/reference/other-technologies/mcp) used to be the way to give agents SDK installation guidance.
The skills replace that part.
They cover the whole integration, not only installation, and they don't need a server running next to the agent.
The MCP server is still useful for evaluating flags from your agent through [OFREP](/docs/reference/other-technologies/ofrep).

## What's next

The skills are still marked as in development, and names and structure may change.
Next up:

- Running the evals in CI on every PR that touches `skills/`, across Claude and GPT models through GitHub Copilot.
- Moving more evals from prompts to seeded projects graded by execution, such as `tsc --noEmit` and `go test -race`.
- Better triggering for the core skill, which is the most likely one to be skipped when an SDK skill loads.
- Skills for SDKs that don't have one yet, starting with PHP.

If a skill gives your agent wrong or missing guidance, [open an issue](https://github.com/open-feature/skills/issues) with the agent and model you used, the prompt, and what the agent did.
New SDK skills are welcome too; open an issue first to agree on scope, and bring eval results.
