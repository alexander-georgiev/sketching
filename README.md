# Cabinet Planner

A browser app for planning cabinets along one measured wall. See the [plan](./RESEARCH_PLAN.md) and the [glossary](./GLOSSARY.md).

## Development

Requires Node.js 22.18 or later.

```sh
npm install
npm run dev      # start the app
npm test         # run the unit tests
npm run test:e2e # run the browser tests
npm run build    # type-check and build to dist/
```

Before running the browser tests for the first time, install their browser with `npx playwright install chromium`.
