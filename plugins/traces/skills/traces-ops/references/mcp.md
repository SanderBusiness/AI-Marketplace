# Traces MCP server

`<TRACES_API_URL>/mcp` is a **read-only** MCP server with the same data as the REST API. When
its tools are available in the session (`mcp__traces__*`), prefer them for lookups: no `curl`,
no millisecond timestamps, and results are already kept small.

| Tool | Use it for |
| --- | --- |
| `list_projects` | Project ids (every other tool needs one) and which project has errors |
| `list_errors` → `get_error` | Error groups, then stack trace, attributes and trace ids of one |
| `search_traces` → `get_trace` | Slow or failed requests, then the spans and logs of one. `spanId` gives one span in full |
| `search_logs` | Log records by text, severity, service or trace |
| `query_nrql`, `get_nrql_schema` | Counts, percentiles and trends; event types and attributes |

- Time windows are `minutes` (length) and optionally `until` (ISO 8601 with offset). Defaults:
  an hour, or a day for projects and errors.
- "The result is too large" means: shorter window, lower `limit` or more filters.
- Not possible through MCP: dashboards, resolving or muting errors, keys and settings. Use the
  REST API (`querying.md`) for those.
- `401`: the token is missing, expired or revoked (`credentials.md`). `429`: more than 120
  requests in a minute, wait for the next one.

## Connecting Claude Code

Let Claude Code read the token from the macOS Keychain, so it is not in any config file:

```bash
claude mcp add-json --scope user traces '{"type":"http","url":"https://traces-api.sanderc.net/mcp","headersHelper":"printf \"{\\\"Authorization\\\":\\\"Bearer %s\\\"}\" \"$(security find-generic-password -s traces-api-token -w)\""}'
```

New sessions pick it up; check with `claude mcp list`.
