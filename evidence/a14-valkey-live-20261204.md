# A14 — external Valkey, worker and uptime evidence (4 December 2026)

## Exact source and hosted scope

- Free synthetic demo: https://supplysphere-portfolio-demo.onrender.com/ — Render Free, Neon PostgreSQL, and a shared Aiven Valkey service accessed by a restricted SupplySphere-only principal. Render's auto-deploy remains disabled. No paid upgrade or production approval.
- [PR #20](https://github.com/Naik1437/SupplySphere/pull/20), Redis isolation and Shippo recovery source commit `2b2d23c95bf30757a01869d82ca5ff39f48ad0f8`.
- [Verify](https://github.com/Naik1437/SupplySphere/actions/runs/47283705463) passed: 17 test files, 251 API/unit/UI tests and 69 Newman assertions. The explicit Redis ACL/BullMQ CI job passed; log (job 144875177274) at 06:47:01 UTC:
```json
{"event":"external_redis_probe_passed","tls":false,"namespace":"supplysphere-ci","acl":"outside-key-denied","eviction":"noeviction","queue":"processed"}
```
CI uses isolated local Redis, not the hosted TLS connection. [CodeQL](https://github.com/Naik1437/SupplySphere/actions/runs/47283705498) and [hosted smoke](https://github.com/Naik1437/SupplySphere/actions/runs/47283705526) also passed.
- Diagnostic-only follow-up commit `1bbbfe84d3bcc7d79c21e667209c709327331c44` passed local TypeScript and ESLint. [Exact Render deployment](https://dashboard.render.com/web/srv-dc94oelg1s2s73ac4vig/deploys/dep-dc96cgnlk1mc73dupugg) manually selected and marked live at 07:07:51 UTC.

## Live startup and recovery

Two initial candidate deploys were rejected before gateway startup. The diagnostic-only commit logged an authentication failure during PING (AUTH, no credentials). The existing dedicated Aiven user's password was re-copied from its own row, the incorrect Render secret was replaced, and the identical commit was redeployed. No Aiven administrator credential, other project's keys, global ACL expansion, or secret value was used in the application or captured in evidence.

External Redis is explicitly required (`ALLOW_EPHEMERAL_REDIS=false`); namespaced keys use `supplysphere-demo:*`. The hosted startup probe tested TLS, noeviction, a temporary synthetic key, denial of a nonexistent outside-namespace key, and a synthetic BullMQ queue job; the probe cleans its own namespace. Actual Render log at 07:06:34 UTC:
```json
{"event":"external_redis_probe_passed","tls":true,"namespace":"supplysphere-demo","acl":"outside-key-denied","eviction":"noeviction","queue":"processed"}
```
Eight migrations were already applied; no pending migration. Subsequent Render log records `{"event":"worker_ready"}`, `{"event":"api_listening","port":4115}`, readiness initially 503 during startup then 200. The deployment was marked Live; browser independently observed HTTPS /api/v1/ready responding `{"data":{"ok":true,"database":"ready"}}` (request ID 2548ae6a-69a9-435e-a1ae-9a9331003c45). Warehouse workspace remained connected and a newly submitted Shippo test request returned `{"id":"SHIPPO_TRANSIT","status":"in_transit","mode":"test"}`.

## External monitoring
Configured repository Actions variable `UPTIME_URLS` to the demo HTTPS origin. No secret in the variable. Main's existing [Uptime check](https://github.com/Naik1437/SupplySphere/actions/workflows/uptime.yml) has a 30-minute schedule. Manually dispatched twice: [run 47286517946](https://github.com/Naik1437/SupplySphere/actions/runs/47286517946) at 07:06:19 UTC (prior active instance) and [run 47286977358](https://github.com/Naik1437/SupplySphere/actions/runs/47286977358) at 07:09:52 UTC (after new release live). Both jobs passed and exact job logs contained `OK https://supplysphere-portfolio-demo.onrender.com`, not the no-variable skip message.

## Assessment disposition and limits
- A08.019 VERIFIED LOCALLY: Shippo adapter test injects persistent 503, bounds retries to at most three, verifies redacted 502 and fresh successful lookup. Also actual test-provider requests succeeded on two hosted releases. This is injected failure, not a real provider outage.
- A14.020 VERIFIED RUNTIME (demo success-path automated startup and real worker job, plus isolated CI and local deployment tests).
- A14.022 VERIFIED RUNTIME (automated namespace access denial confirmed both CI and TLS host; includes previous local network checks).
- A14.002 PARTIAL: TLS and restricted roles/key isolation demonstrated; no private network for managed endpoints or external port scan.
- A14.005 PARTIAL: external monitoring configured and both real checks succeeded; alert delivery, sustained availability, backup freshness, and production SLO remain unverified.
- A14.003 PARTIAL: prior encrypted Neon logical restore remains verified in its limited scope; no scheduled production backup or managed Valkey restore performed.
- A14.019 and A14.023 PARTIAL: auth failure was fail-closed/redacted and corrected, not a controlled hosted failed-migration or full rollback exercise.
- A14.006 hosted supplier signature integration, independent review and approval-based production promotion remain open. The free Render instance sleeps; external Redis is no longer embedded/ephemeral to Render, but provider-level persistence/restore and long-term uptime are not guaranteed.
