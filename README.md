# StubJolt

**Reproduce API failures and edge cases while developing your frontend.**

## The problem

During local development, APIs tend to respond quickly and return predictable data. That makes it easy to miss bugs like a checkout spinner that never stops after a server error, or a product grid that breaks when the API returns an empty list.

## How StubJolt helps

StubJolt runs between your frontend and its API. Use its local dashboard to delay requests, inject HTTP errors, drop connections, return malformed JSON, or change fields in real responses. You can also mock an endpoint before its backend exists. Save rules in JSON to reproduce the same conditions with teammates.

The dashboard shows what happened to each request. Use your frontend or browser tests to verify how the UI responded. Everything runs locally with no account, database, or Docker.

## Run your first demo

From the repository root, with Node.js 20.19+, 22.13+, or 24+:

```sh
npm ci
npm run build
```

Start the included sample backend in one terminal:

```sh
npm run demo
```

In a second terminal:

```sh
node bin/stubjolt.js --target http://127.0.0.1:3000
```

Open **http://127.0.0.1:8081** for the dashboard. Open **http://127.0.0.1:8080/api/welcome** to generate your first mocked request. Open **http://127.0.0.1:8080/api/items** to reach the sample backend through the proxy.

Choose **Rate limited**, refresh the API page, and see HTTP 429 in the traffic inspector. Choose **Normal** to clear global chaos. Global presets supply defaults; explicit settings on the first matching enabled route rule override those defaults.

To use your actual backend, replace the target URL and set your frontend's API base URL to `http://127.0.0.1:8080`. Your frontend's existing CORS requirements still apply: configure the backend/mock response headers for your frontend origin, or use your frontend dev server's proxy feature.

`npx stubjolt` becomes available after this package is published to npm; this source checkout runs with `npm start`. Nothing has been published automatically.

## How it works

```mermaid
flowchart LR
  App[Your frontend] --> Capture[Capture request]
  Capture --> Rules[Match config rules]
  Rules --> Chaos[Delay / drop / error]
  Chaos --> Source{Mock configured?}
  Source -->|Yes| Mock[Generate mock]
  Source -->|No| Backend[Your backend]
  Backend --> Mutate[Mutate JSON fields]
  Mock --> Finalize[Optional malformed JSON]
  Mutate --> Finalize
  Finalize --> App
  Finalize --> Logs[200-request memory buffer]
  Logs -->|WebSocket| Dashboard[React dashboard]
  Dashboard -->|Control API| Config[Local JSON config]
  Config --> Rules
```

The CLI is the power switch. It starts two local servers in one Node process. Port 8080 handles your app's API requests; port 8081 serves the dashboard and its control API. The proxy reads an in-memory config snapshot per request. Dashboard edits are validated, saved atomically, and activated immediately. External file edits are detected with `fs.watchFile`; invalid edits leave the last valid config active. Traffic is kept in RAM and disappears when you stop the tool.

## Configuration

The first launch creates `stubjolt.config.json`. The dashboard includes toggles, latency and error sliders, presets, a JSON editor for full configuration, and a request inspector with Create Rule from Request.

```json
{
  "global": {},
  "rules": [
    {
      "id": "empty-items",
      "enabled": true,
      "method": "GET",
      "path": "/api/items",
      "delayMs": 1000,
      "mutate": { "data.items": [], "user.avatar": null }
    },
    {
      "id": "new-endpoint",
      "enabled": true,
      "method": "GET",
      "path": "/api/profile",
      "mock": { "status": 200, "body": { "name": "{{faker.person.firstName}}" } }
    }
  ]
}
```

Methods accept `*` or an exact method. Paths accept exact matches or a trailing `/*` prefix pattern; query strings are ignored for matching. Rules are evaluated in array order; the first enabled match wins. Mutations use dot-separated fields, including array indices. Mock responses bypass the backend; mutations apply to upstream JSON objects or arrays.

Chaos fields: `delayMs`, `jitterMs` (additional random delay from 0 to the configured value), `errorRate` (0–1), `errorStatus` (400–599), `errorBody`, `dropConnection`, `malformedJson`. Faker placeholders return strings. Malformed JSON replaces a JSON response with deliberately invalid output.

## Import mocks

Run `node bin/stubjolt.js --import ./openapi.json` to import JSON OpenAPI response examples or simple schemas. You can also import a JSON object containing a `rules` array. Imported rules are placed first. OpenAPI support covers static paths, local schema references, and JSON success responses; parameterized paths are reported and skipped. YAML and complex schema composition are not supported in this version.

## Project map

- `bin/stubjolt.js`: command-line flags.
- `src/index.js`: starts and stops both servers.
- `src/config.js`: validates, saves, watches configuration and defines presets.
- `src/proxy.js`: request/response pipeline and upstream forwarding.
- `src/rules.js`, `src/mock.js`, `src/mutate.js`: focused rule, mock and mutation helpers.
- `src/traffic.js`: bounded traffic buffer and events.
- `src/ui-server.js`: static dashboard, REST endpoints and WebSocket stream.
- `ui/src/`: React dashboard and Tailwind/CSS styling.
- `examples/backend.js`: disposable sample API.
- `test/`: Node integration tests. Run `npm test`.

## Scope and limits

Both servers bind to loopback. This development tool captures headers and bodies, which can contain secrets; use test credentials. Requests and upstream responses are buffered up to 2 MB; inspector bodies are truncated to 32 KB. This version handles regular HTTP APIs, not streaming responses, SSE, WebSocket proxying, or compressed-response mutation. It requests uncompressed upstream responses. File changes can be reloaded into the dashboard using Reload file. Stop servers with Ctrl+C.

## Contributing

Bug reports, documentation improvements, and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks, and what to include in a report.

## License

MIT. See [LICENSE](LICENSE).
