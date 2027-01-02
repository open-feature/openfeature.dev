---
title: 'Test an API lookup behind an OpenFeature flag'
description: 'Use the OpenFeature in-memory provider to verify that a server-side feature flag gates an optional API call, including the missing-flag fallback.'
date: '2026-12-04'
slug: 'test-gated-api-lookups'
tags: [feature-flags, javascript]
authors:
  - name: 'Zhang Bo'
    title: 'EasyDown maintainer'
    url: 'https://github.com/Mr-ZhangBo'
    image_url: 'https://raw.githubusercontent.com/Mr-ZhangBo/website/2d13d15b1254ebf04706f3c486c712b36edae412/content/authors/zhang-bo/zhang-bo.jpg'
---

A server-side feature flag can control whether a request performs an optional API lookup.

That gate also matters when a flag key disappears from the provider configuration.

A small test with OpenFeature's in-memory provider lets you verify how many times the service is called in both situations.

<!--truncate-->

I maintain EasyDown, a paid API for retrieving media metadata from supported public posts.

The [EasyDown API documentation](https://easydown.org/docs/en/api) is one example of where an application might obtain the additional metadata for a preview.

The code below uses a local fixture that counts calls and returns a synthetic duration.

## Check the work at the call boundary

Read the flag with `getBooleanDetails` and choose `false` as the fallback.

Evaluate the flag before starting the optional lookup.

Keep the reason and error code in the result so a configured off variant and a failed evaluation can be diagnosed separately.

Use a different OpenFeature domain for each provider configuration in the test.

Each domain gets a newly initialized provider and its own client.

The same function under test runs unchanged in all three cases.

## Run the example

Install the SDK in a scratch Node.js project.

I ran the example with Node.js 24 and OpenFeature Server SDK 1.23.0.

```sh
npm install --save-exact @openfeature/server-sdk@1.23.0
```

Save the example as `preview-flags.mjs` and run `node preview-flags.mjs`.

```javascript
import assert from 'node:assert/strict';
import { InMemoryProvider, OpenFeature } from '@openfeature/server-sdk';

const flagKey = 'preview-metadata';

async function buildPreview(client, postId, loadMetadata) {
  const details = await client.getBooleanDetails(flagKey, false);
  const metadata = details.value ? await loadMetadata(postId) : null;
  return {
    postId,
    metadata,
    reason: details.reason,
    errorCode: details.errorCode ?? null,
  };
}

function configured(variant) {
  return {
    [flagKey]: {
      variants: { off: false, on: true },
      defaultVariant: variant,
      disabled: false,
    },
  };
}

const scenarios = [
  { domain: 'configured-off', flags: configured('off'), calls: 0, errorCode: null },
  { domain: 'configured-on', flags: configured('on'), calls: 1, errorCode: null },
  { domain: 'missing-flag', flags: {}, calls: 0, errorCode: 'FLAG_NOT_FOUND' },
];

for (const scenario of scenarios) {
  await OpenFeature.setProviderAndWait(scenario.domain, new InMemoryProvider(scenario.flags));
  const client = OpenFeature.getClient(scenario.domain);
  const calls = [];
  const result = await buildPreview(client, 'fixture-post', async (postId) => {
    calls.push(postId);
    return { durationSeconds: 12 };
  });

  assert.deepEqual(calls, scenario.calls ? ['fixture-post'] : []);
  assert.deepEqual(result.metadata, scenario.calls ? { durationSeconds: 12 } : null);
  assert.equal(result.errorCode, scenario.errorCode);
  console.log(`${scenario.domain}: ${calls.length} lookup(s), reason=${result.reason}`);
}
```

The call counter and detailed evaluation show the following results.

| Scenario | Metadata calls | Reason | Error code |
| --- | --- | --- | --- |
| Flag configured off | 0 | `STATIC` | None |
| Flag configured on | 1 | `STATIC` | None |
| Flag key missing | 0 | `ERROR` | `FLAG_NOT_FOUND` |

The missing key returns the default value supplied by the caller.

The test checks the counter as well as the response so a lookup that starts too early will fail the test even if its result is discarded.

## Carry the test over to the production provider

Keep the same boundary test when you swap the in-memory provider for a production provider.

Choose the fallback based on what your application should do while a feature is unavailable.

An optional preview can return its basic response and leave the extra work gated off.

Evaluating the flag and performing the API call are separate steps.

Test failures from the API itself separately when the flag is on.

For operational visibility, record the flag reason and error code alongside the count of requests that actually cross the API boundary.

*All three cases passed locally with synthetic inputs, and AI assisted with drafting.*
