# Contributing to StubJolt

Thanks for helping make API edge cases easier to reproduce.

## Set up locally

Fork and clone the repository. From the repository root, run:

```sh
npm ci
npm run build
npm test
```

Follow the [demo walkthrough](README.md#run-your-first-demo) to try changes against the sample backend. Use a supported Node.js version listed in the README.

## Report a bug

Open a GitHub issue with your Node.js version, operating system, steps to reproduce, and the expected and actual behavior. Include a minimal rule or sample response when it helps. Remove credentials, private URLs, and sensitive request or response data.

## Submit a pull request

1. Create a branch for one focused change. For larger features, open an issue first to discuss the proposed behavior.
2. Run the build and test suite. For proxy changes, cover the behavior with an integration test where practical. For dashboard changes, describe what you checked in the browser.
3. Update the README if commands, configuration, or user-facing behavior change.
4. Open a pull request explaining the problem, what changed, and how you verified it.
