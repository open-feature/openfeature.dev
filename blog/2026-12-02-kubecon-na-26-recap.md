---
slug: 'kubecon-na-2026-and-whats-next-for-mobile'
title: "KubeCon NA 2026, and What's Next for Mobile"
date: 2026-12-02
authors: [toddbaert]
image: /img/blog/2026-12-02-kubecon-na-26-recap/salt-palace-crowd.jpg
description: "KubeCon NA 2026 recap, and why we're looking to mobile developers"
tags: [mobile, kotlin, swift, flutter, dart, contributing, kubecon, cncf]
---

Hello from the OpenFeature community!
KubeCon NA 2026 is behind us, and it was a good look at how far OpenFeature has come on the server side.
It also got us thinking about where we'd like to see the same momentum next: mobile.

<!--truncate-->

## KubeCon NA 2026

<img src={require('@site/static/img/blog/2026-12-02-kubecon-na-26-recap/salt-palace-crowd.jpg').default} />

Thanks to everyone who came by the kiosk or caught one of our talks in Salt Lake City!
If you missed them, the recordings are now up on the [CNCF YouTube channel](https://www.youtube.com/c/cloudnativefdn):

- [▶️ How We Are Enabling Feature Flagging At Scale](https://www.youtube.com/watch?v=wJ_mhwXU6JE), by Juan Bernal from CVS Health
  - how CVS Health built a standardized, open source flagging platform on OpenFeature ([slides](https://cdn.sessionize.com/download/isfashek~SfPEFJhdWhtz735ytgHSq8.pdf~kubecon-cloudnativecon-north-america-2026-branded-powerpoint.pdf))
- [▶️ Hope Is Not a Rollout Strategy: Balancing (AI) Quality, Cost, and Risk Through Experimentation](https://www.youtube.com/watch?v=gAnlfFZ2M-M), by Todd Baert from Dynatrace
  - a reference experimentation loop using OpenFeature, flagd, and OpenTelemetry
- OpenFeature Update from the Maintainers, by Jonathan Norris and Todd Baert from Dynatrace (recording to follow)
  - what it means now that platforms like Cloudflare, Google Cloud, Dynatrace, and Datadog build their feature flag products on OpenFeature
- [▶️ OpenFeature as a Control Plane for OpenTelemetry](https://www.youtube.com/watch?v=tvc7MmpJ82Y), by Simon Schrottner from Flagsmith and Juliano Costa from Dash0
  - adjusting telemetry verbosity at runtime with feature flags

## The Other End of the Wire

Looking at that list, every one of those talks is about servers, platforms, and telemetry pipelines.
That's no surprise at a cloud native conference, and it reflects where most of our contributors spend their time.
Of course, a lot of feature flags are evaluated on mobile devices, too.

Even without feature flags, if you ship a bug in a backend service, you can roll back or redeploy, and it's gone in minutes.
If you ship a bug in a mobile app, you submit a fix, wait for app store review, and then wait again for users to actually update.
Some of them never will.

For a mobile team, a feature flag is often the only way to turn something off once it's in users' hands.
That makes the client SDKs evaluating those flags pretty important!

OpenFeature has SDKs for [Kotlin](https://github.com/open-feature/kotlin-sdk), [Swift](https://github.com/open-feature/swift-sdk) and [Dart/Flutter](https://github.com/open-feature/dart-sdk), but they have far fewer contributors than our server-side SDKs.
We'd like to change that.

## Why Contribute

Contributing to a CNCF project is public and easy to point to; it's a nice thing to have on your GitHub profile and resume.
Mobile developers are relatively rare in the cloud native space, so your contributions will stand out.

The mobile SDKs are also small.
You can read through most of one in an afternoon, and the problems are interesting ones:

- offline evaluation and persisting flag state between launches
- app lifecycle concerns, like backgrounding and cold starts
- Kotlin Multiplatform, Swift concurrency, and Flutter across iOS, Android and web
- providers built on [OFREP](/specification/appendix-c), which are mostly HTTP and caching

## Getting Started

Each SDK has a list of issues that are good places to start:

- <img src="/img/blog/2026-12-02-kubecon-na-26-recap/kotlin.svg" alt="Kotlin" height="20" style={{verticalAlign: "middle"}} /> [Kotlin](https://github.com/open-feature/kotlin-sdk/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22%2C%22help%20wanted%22)
- <img src="/img/blog/2026-12-02-kubecon-na-26-recap/swift.svg" alt="Swift" height="20" style={{verticalAlign: "middle"}} /> [Swift](https://github.com/open-feature/swift-sdk/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22%2C%22help%20wanted%22)
- <img src="/img/blog/2026-12-02-kubecon-na-26-recap/dart.svg" alt="Dart" height="20" style={{verticalAlign: "middle"}} /> <img src="/img/blog/2026-12-02-kubecon-na-26-recap/flutter.svg" alt="Flutter" height="20" style={{verticalAlign: "middle"}} /> [Dart/Flutter](https://github.com/open-feature/dart-sdk/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22%2C%22help%20wanted%22)

Come say hi in [#openfeature](https://cloud-native.slack.com/archives/C0344AANLA1) on the CNCF Slack, or join one of our [community meetings](/community).
We're happy to help you find something to work on.
