# Runner Service

The runner service (`@compass/runner`) is a standalone Node HTTP server in `services/runner/` that schedules and executes hardware test and circuit synthesis jobs inside isolated Docker containers. It receives complete self-contained job payloads over loopback HTTP and never reads course packs or the content index.

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Runner HTTP API
    participant Q as FIFO Job Queue
    participant D as Docker Sandbox
    C->>S: POST /v1/jobs (JobRequest)
    S->>Q: Enqueue job
    S-->>C: 202 { job }
    Q->>D: docker run (read-only /solution, /output)
    C->>S: GET /v1/jobs/:id?wait=30000&state=queued&position=0
    D-->>Q: Bounded output files
    S-->>C: 200 { job } (terminal result or error)
```

Request flow through the runner HTTP server, in-memory queue, and Docker sandbox.

## Registered Runner Kinds

`packages/schema/src/registry.ts` defines the six runner kinds that Compass supports. Each kind binds a versioned identifier to a purpose (`test` or `circuit`), a Docker image tag, an image directory under `services/runner/images/`, accepted course languages, and pinned tool versions.

| Kind | Purpose | Image Tag | Image Directory | Languages | Tools |
|---|---|---|---|---|---|
| `iverilog-cocotb@1` | `test` | `compass/iverilog-cocotb:1` | `iverilog-cocotb-1` | `verilog` | Python 3.12, Icarus Verilog 11.0, cocotb 2.0.0 |
| `iverilog-native@1` | `test` | `compass/iverilog-native:1` | `iverilog-native-1` | `verilog` | Python 3.12, Icarus Verilog 11.0-1.1+b1, native testbenches |
| `yosys-digitaljs@1` | `circuit` | `compass/yosys-digitaljs:1` | `yosys-digitaljs-1` | `verilog` | Yosys 0.23, yosys2digitaljs 0.10.3 |
| `ghdl-cocotb@1` | `test` | `compass/ghdl-cocotb:1` | `ghdl-cocotb-1` | `vhdl` | Python 3.12, GHDL 2.0.0+dfsg-6.2, cocotb 2.0.0 |
| `ghdl-native@1` | `test` | `compass/ghdl-native:1` | `ghdl-native-1` | `vhdl` | Python 3.12, GHDL 2.0.0+dfsg-6.2, native testbenches |
| `ghdl-yosys-digitaljs@1` | `circuit` | `compass/ghdl-yosys-digitaljs:1` | `ghdl-yosys-digitaljs-1` | `vhdl` | GHDL 2.0.0+dfsg-6.2, Yosys 0.23-6, yosys2digitaljs 0.10.3 |

A released runner image never changes in a way that alters simulation or synthesis results. Tool upgrades introduce a new kind such as `@2` in a new directory with its own registry entry.

## Loopback HTTP API

The runner service binds exclusively to `127.0.0.1` on `COMPASS_RUNNER_PORT` (default `3101`) with no authentication. Every response sets `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

Request bodies cannot exceed `8 MiB` (`MAX_BODY_BYTES`). `POST /v1/jobs` requires `Content-Type: application/json` (`415` otherwise) to prevent cross-site form posts. Before the server queues a job, it validates `JobRequest` against `SOURCE_LIMITS` (at most `16` source files, `64 KiB` per source file, and `256 KiB` for checks). Then `checkJobRequest` verifies that the solution file is present and non-empty, filenames do not collide case-insensitively, `sourceOrder` lists every HDL file once when supplied, and any `taskId` exists in `tasks`.

| Method and Path | Query Parameters | Success Response | Error Codes |
|---|---|---|---|
| `GET /v1/health` | None | `200 RunnerHealth` (`status`, `runners[]`, `queue`) | `405` |
| `POST /v1/jobs` | None | `202 { job: Job }` | `400`, `405`, `413`, `415`, `429` (`queue-full`, `Retry-After: 1`), `503` (`shutting-down`) |
| `GET /v1/jobs/:id` | `?wait=<ms>` (`0`–`30000`), `&state=<JobState>`, `&position=<int>` | `200 { job: Job }` | `400` (`invalid-wait`), `404` (`not-found`), `405` |
| `DELETE /v1/jobs/:id` | None | `200 { job: Job }` | `404`, `405` |

Every error response uses the `ApiError` shape `{ error: { code, message } }`. `DELETE /v1/jobs/:id` cancels a queued or active job and removes any active container.

## Long-Polling Behavior

`GET /v1/jobs/:id` supports long-polling without fixed polling intervals. When a caller passes `?wait=<ms>` without `state`, the server holds the response until the job enters a terminal state or `wait` milliseconds elapse, capped at `MAX_WAIT_MS` (`30,000` ms).

When a caller also supplies `&state=<JobState>` and optional `&position=<int>`, the server returns immediately once `differsFrom(job, seen)` becomes true. A job differs from the last seen state when `job.state !== seen.state`, or when `job.state === "queued"` and `job.position !== seen.position`. A request with `position` and no `state` returns `400` with code `invalid-wait`. If the HTTP client disconnects while the server waits, an `AbortController` releases the waiter.

## Job States and Queue

Every job moves through a deterministic lifecycle defined by `JobState` in `packages/schema/src/runner.ts`.

```mermaid
flowchart LR
    queued["queued"] --> running["running"]
    running --> succeeded["succeeded"]
    running --> failed["failed"]
    queued --> cancelled["cancelled"]
    running --> cancelled
```

Job state transitions in the runner queue.

The states `"succeeded"`, `"failed"`, and `"cancelled"` are terminal. A `"succeeded"` test job carries a `TestJobResult` with a `RunReport` (`pass`, `fail`, or `error`), simulation `log`, optional VCD `waveform`, `imageId`, and `durationMs`. A `"succeeded"` circuit job carries a `CircuitJobResult` with the DigitalJS `circuit` object, `ports`, `warnings`, `imageId`, and `durationMs`.

A `"failed"` job carries a `JobError` whose `kind` is one of five values. `"unavailable"` signals that Docker or the image is absent, and `"timeout"` signals a wall-clock timeout. `"execution"` marks an unexpected container exit, `"invalid-result"` marks missing or invalid output JSON, and `"design"` marks an HDL design rejection from the circuit runner.

The in-memory FIFO queue runs `DEFAULT_CONCURRENCY = 2` workers by default, configurable from `1` to `64` via `COMPASS_RUNNER_CONCURRENCY`. It accepts up to `DEFAULT_CAPACITY = 32` queued jobs and returns `429` with `Retry-After: 1` when full. Finished jobs stay in memory for `DEFAULT_RETENTION_MS = 10 minutes` and do not survive a restart. On `SIGINT` or `SIGTERM`, the service closes the HTTP server, cancels all queued and active jobs, removes active containers, and exits cleanly.

## Docker Sandbox Profiles

Every job runs in a fresh container launched via `docker run` with strict isolation flags: `--rm`, `--pull never`, `--init`, `--network none`, `--cpus 1`, `--pids-limit 64`, `--read-only`, `--cap-drop ALL`, `--security-opt no-new-privileges`, and `--user 65534:65534`.

The launcher mounts a temporary input directory read-only at `/solution`. That directory holds source files, the checks file, `.meta/config.json`, and `.meta/request.json` for test jobs. A writable output directory (mode `0777`) mounts at `/output`. Each container runs under a wall-clock timeout of `20` seconds (`DEFAULT_TIMEOUT_MS`), while test images enforce a `10`-second internal simulation limit that reports an `error` `RunReport`. On completion, timeout, cancellation, or error, the launcher executes `docker rm -f` and removes the temporary scratch directory.

Output files from `/output` pass through `readBounded` and `readOptional`, which verify regular files via `lstat` and open them with `O_RDONLY | O_NOFOLLOW | O_NONBLOCK` to reject symlinks, special files, and oversized payloads. The table lists the resource and output limits for each sandbox profile.

| Profile | Runner Kinds | Memory (No Swap) | `--ulimit fsize` | `/tmp` tmpfs | `maxBuffer` | Output Read Limits |
|---|---|---|---|---|---|---|
| `TEST_PROFILE` | `iverilog-cocotb@1`, `iverilog-native@1` | `256m` | `1 MiB` | `rw,nosuid,size=64m` | `128 KiB` | `results.json` `256 KiB`, `simulation.log` `32 KiB`, `waveform.vcd` `512 KiB` |
| `GHDL_TEST_PROFILE` | `ghdl-cocotb@1`, `ghdl-native@1` | `256m` | `8 MiB` | `rw,nosuid,exec,size=64m` | `128 KiB` | `results.json` `256 KiB`, `simulation.log` `32 KiB`, `waveform.vcd` `512 KiB` |
| `CIRCUIT_PROFILE` | `yosys-digitaljs@1`, `ghdl-yosys-digitaljs@1` | `512m` | `4 MiB` | `rw,nosuid,size=64m` | `32 KiB` | `result.json` `2 MiB` |
