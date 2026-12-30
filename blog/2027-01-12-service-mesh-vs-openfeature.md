---
title: 'Service Mesh vs. OpenFeature: The Showdown'
description: 'Service meshes and OpenFeature can both handle canary and progressive rollouts. Where each one wins, what each one costs, and how they work together.'
date: 2027-01-12
categories: ['OpenFeature', 'Feature Flags', 'CloudNative']
tags: [service mesh, progressive delivery, canary, feature flags, opentelemetry]
slug: 'service-mesh-vs-openfeature'
authors: ['aepfli']
---

Service meshes and OpenFeature can both handle canary and progressive rollouts, and both let you reduce risk when shipping change.
They go about it very differently, and this post grew out of a discussion about which one to use.

<!--truncate-->

## The fundamental difference

Service meshes handle routing at the infrastructure level, outside your application.
OpenFeature lives inside your application, as part of your code.

That changes what you ship:

- **With a service mesh**, you run two artifacts in parallel (blue/green, canary, versioned deployments), and for each request the mesh decides which one serves it.
- **With OpenFeature**, all code paths live in the same artifact, and the application decides at runtime which one to take.

Traffic shifting between two artifacts implicitly asserts that both behave the same, or close to it.
You're checking that the new version is safe, not choosing who gets which behavior.
Once the behavior is meant to differ, that choice matters, and a mesh can only base it on what's visible in the request.
Routing on a header or a cookie gets you a simple opt-in, but anything the request doesn't carry is out of reach.

## Where service meshes win

**Identical-behavior changes.**
A pure refactor, a dependency upgrade, a low-level setting like a GC algorithm: there's no reason to bucket users, you just want a binary change to land safely.
A mesh is ideal here, and it keeps flag logic out of your application.

**Separation of concerns.**
Different versions live in different artifacts, so accidental side effects between them are limited to what they share, usually the database.

**Ownership and blast radius.**
Platform teams can shift or revert traffic without a deployment, and without depending on how each team handles its flags.

**Consistency across languages.**
The proxy behaves the same no matter what runs behind it.

## Where the mesh gets expensive

The mesh model works well with one or two variants.
It stops scaling when you want several at once, such as internal dogfooding, a migration, and premium features:

- Each artifact needs its own build, its own running instances, and a way to be separated in code (branches, build flags, etc.).
- Every variation is a configuration change in the platform layer, which not every developer has access to or is familiar with.
- The combinations multiply.
  Ten independent switches mean 1,024 combinations, and nobody is going to build 1,024 artifacts and shift traffic between them.

## Where OpenFeature shines

**Anything where behavior is meant to differ.**
A new code path you want full control over: who sees it, who opts in, who is excluded, and when it expands.

**Integrating early.**
Long-lived implementations used to mean long-lived branches.
With flags, changes land on `main` early behind a switch, and you can start experimenting sooner without touching service configuration.

**Rich [evaluation context](/docs/reference/concepts/evaluation-context).**
Say you want to experiment with teenage users in Germany on Android devices.
With a mesh, that data has to be available at the request level, which usually means building and running something like an `ext_proc` or `ext_authz` service in the hot path.
In the application, you often have it already, and if you don't, you only look it up where the flag is evaluated rather than on every request.

**Observability.**
OpenTelemetry has [semantic conventions for feature flags](https://opentelemetry.io/docs/specs/semconv/feature-flags/), so with a [hook](/docs/reference/concepts/hooks) in place, every evaluation can be recorded with the variant the user received, right next to the trace it belongs to.
That makes experiments much easier to analyze than correlating routing config with traffic after the fact.

## Where OpenFeature gets expensive

**Flag debt.**
Unremoved flags turn into invisible code branches.
Routing configuration is often easier to see and audit, so flags need owners, expiry dates, and regular cleanup.

**Combinations.**
Those 1,024 combinations don't disappear with flags, they move into one artifact.
You don't have to build them anymore, but you still have to decide which ones to test.

**The SDK problem.**
The strongest argument against application-level flagging is that every SDK needs to support the same feature set, behave consistently, and be used properly everywhere.
The mesh is centralized at the infrastructure level, so it has less complexity here.

It's why standardization is such a focus for OpenFeature:

- **One API across languages.** Evaluating a flag looks the same in Java, Go, JavaScript, or Python.
- **Shared semantics.** Evaluation context, default values, error handling, and hooks follow a shared [specification](/specification) rather than each vendor's interpretation.
- **[Providers](/docs/reference/concepts/provider) instead of lock-in.** The flag backend is swappable behind the API.

A specification alone doesn't make every provider behave the same, though, and we've found differences between providers, and even between languages of the same one.
So we're building a [conformance suite](https://github.com/open-feature/spec/issues/417) that runs the same scenarios against providers in every language.

## Which one should I use?

| Situation                                                                             | Reach for    |
| ------------------------------------------------------------------------------------- | ------------ |
| Refactor, dependency upgrade, or low-level setting where behavior should be identical | Service mesh |
| Shipping a new version of a service                                                   | Service mesh |
| Platform team needs to shift or revert traffic without a deploy                       | Service mesh |
| New code path where you need control over who gets it                                 | OpenFeature  |
| Targeting by user attributes or third-party data                                      | OpenFeature  |
| Opt-in, exemptions, or gradual expansion by cohort                                    | OpenFeature  |
| Experiments you want to analyze via traces                                            | OpenFeature  |
| Several variants at once (dogfooding, migration, premium)                             | OpenFeature  |

If you're asserting that nothing changes for users, use traffic shifting.
If you're not, use a feature flag.

## Better together

You can use both, the mesh to roll out the artifact and OpenFeature to roll out the features inside it.

What we haven't solved is how the two talk to each other.
Could the mesh carry the flag decision or targeting information with the request, for example in a header or as OpenTelemetry baggage, so both layers agree on which variant a user receives?
If you're running both today, we'd love to hear how you connect them in the [#openfeature channel on the CNCF Slack](https://cloud-native.slack.com/archives/C0344AANLA1).
