// Local relay: Claude Code hooks post events here, the iCUE widget reads the combined state.
const { execFile } = require("child_process");
const fs = require("fs");
const http = require("http");
const path = require("path");

const port = Number(process.env.CLAUDE_CRAB_PORT || 47821);
// "localhost" can resolve to either one, so listen on both loopback addresses
const hosts = ["127.0.0.1", "::1"];

// How long one-off moments stay on screen before falling back
const momentDurations = {
  "session-start": 3000,
  "failed": 2500,
  "finished": 6000,
  "interrupted": 2500,
  "model-switch": 4000,
  "task-done": 4000,
  "test-pass": 4000,
  "test-fail": 4000,
  "fireworks": 5000,
  "dizzy": 4000,
  "joining": 2000,
  "handoff": 4000,
};

// Each look stays up at least this long, so quick tool calls don't flicker at 2 fps
const holdMilliseconds = 3000;
// These cut in right away, since they matter more than a steady look
const cutStates = new Set([
  "permission", "waiting", "failed", "api-error", "interrupted", "finished", "task-done",
  "test-pass", "test-fail", "fireworks", "dizzy", "session-start", "compacting", "model-switch",
  "joining", "handoff",
]);
const workingStates = new Set([
  "thinking", "reading", "editing", "terminal", "web", "planning", "connector", "testing",
  "git", "installing", "shipping", "compacting",
]);

const longTurnMilliseconds = 5 * 60 * 1000;
const dizzyFailureCount = 3;
const staleSessionMilliseconds = 30 * 60 * 1000;
const sessions = new Map();
const listeners = new Set();
let lastActivityAt = Date.now();

// Optional settings in config.json next to this file, like the weather location
const configPath = path.join(__dirname, "config.json");
let config = {};
try {
  config = JSON.parse(fs.readFileSync(configPath, "utf8"));
} catch {
  config = {};
}

function bashKind(command) {
  const text = String(command || "");
  if (/\b(pytest|jest|vitest|mocha|phpunit|rspec|ctest|go\s+test|cargo\s+test|dotnet\s+test|(npm|pnpm|yarn|bun)\s+(run\s+)?test)\b/i.test(text)) return "testing";
  if (/\bgit\s+(commit|push)\b/i.test(text)) return "git";
  if (/\b((npm|pnpm|yarn|bun)\s+(i|install|add|ci)|pip3?\s+install|winget\s+install|choco\s+install|cargo\s+(add|install)|dotnet\s+add|uv\s+(add|pip\s+install))\b/i.test(text)) return "installing";
  if (/\b(docker\s+(build|push|compose\s+up)|kubectl|vercel|railway\s+up|gh\s+pr\s+create|npm\s+publish|git\s+tag)\b/i.test(text)) return "shipping";
  return "terminal";
}

function toolState(toolName, toolInput) {
  const name = toolName || "";
  if (["Read", "Grep", "Glob", "LS", "NotebookRead"].includes(name)) return "reading";
  if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(name)) return "editing";
  if (["Bash", "PowerShell"].includes(name)) return bashKind(toolInput && toolInput.command);
  if (["BashOutput", "KillShell", "Monitor"].includes(name)) return "terminal";
  if (["WebSearch", "WebFetch"].includes(name)) return "web";
  if (name.startsWith("mcp__Claude_Browser__") || name.startsWith("mcp__claude-in-chrome__") || name.startsWith("mcp__chrome-devtools__")) return "web";
  if (["TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "mcp__ccd_turn__update_plan"].includes(name)) return "planning";
  if (name.startsWith("mcp__")) return "connector";
  return "thinking";
}

// Short text for what the tool is touching, like a file name or command
function toolDetail(toolName, toolInput) {
  if (!toolInput || typeof toolInput !== "object") return toolName || "";
  const filePath = toolInput.file_path || toolInput.notebook_path || toolInput.path;
  if (filePath) return path.basename(String(filePath));
  if (toolInput.command) return String(toolInput.command).split("\n")[0].slice(0, 60);
  if (toolInput.pattern) return String(toolInput.pattern).slice(0, 60);
  if (toolInput.query) return String(toolInput.query).slice(0, 60);
  if (toolInput.url) {
    try {
      return new URL(String(toolInput.url)).hostname;
    } catch {
      return String(toolInput.url).slice(0, 60);
    }
  }
  if (toolName && toolName.startsWith("mcp__")) return toolName.split("__")[1] || toolName;
  return toolName || "";
}

function newEntity(fields) {
  return {
    state: "idle",
    detail: "",
    momentState: null,
    momentUntil: 0,
    shownState: null,
    shownSince: 0,
    failureStreak: 0,
    commandKinds: new Map(),
    updatedAt: Date.now(),
    ...fields,
  };
}

function newTurn() {
  return { startedAt: Date.now(), edits: 0, files: new Set(), commands: 0, testsPassed: 0, testsFailed: 0 };
}

function getSession(event) {
  const sessionId = event.session_id || "unknown";
  let session = sessions.get(sessionId);
  if (!session) {
    session = newEntity({
      id: sessionId,
      project: event.cwd ? path.basename(event.cwd) : "",
      agents: new Map(),
      turn: null,
      summary: "",
    });
    sessions.set(sessionId, session);
  }
  if (event.cwd) session.project = path.basename(event.cwd);
  session.updatedAt = Date.now();
  return session;
}

// One-off moment that shows for a while, then the steady state comes back
function setMoment(entity, momentState, steadyState) {
  entity.momentState = momentState;
  entity.momentUntil = Date.now() + (momentDurations[momentState] || 3000);
  if (steadyState) entity.state = steadyState;
}

function setSteady(entity, steadyState, detail) {
  entity.state = steadyState;
  // Let a new helper finish walking in before it switches to its task
  if (entity.momentState !== "joining") {
    entity.momentState = null;
    entity.momentUntil = 0;
  }
  if (detail !== undefined) entity.detail = detail;
}

function getAgent(session, event) {
  const agentId = event.agent_id;
  let agent = session.agents.get(agentId);
  if (!agent) {
    agent = newEntity({
      id: agentId,
      type: event.agent_type || "general-purpose",
      state: "thinking",
      momentState: "joining",
      momentUntil: Date.now() + momentDurations.joining,
      removeAt: 0,
    });
    session.agents.set(agentId, agent);
  }
  if (event.agent_type) agent.type = event.agent_type;
  agent.updatedAt = Date.now();
  return agent;
}

function finishAgent(agent) {
  if (agent.removeAt) return;
  setMoment(agent, "handoff");
  agent.removeAt = Date.now() + momentDurations.handoff;
}

function turnSummary(turn) {
  if (!turn) return "";
  // Kept short so it fits one line on the 248 pixel screen
  const parts = [];
  if (turn.edits > 0) {
    const fileCount = turn.files.size;
    parts.push(`${turn.edits} edit${turn.edits === 1 ? "" : "s"}`, `${fileCount} file${fileCount === 1 ? "" : "s"}`);
  }
  if (turn.testsPassed + turn.testsFailed > 0) parts.push(turn.testsFailed > 0 ? "tests ✗" : "tests ✓");
  else if (turn.commands > 0 && turn.edits === 0) parts.push(`${turn.commands} command${turn.commands === 1 ? "" : "s"}`);
  const minutes = Math.round((Date.now() - turn.startedAt) / 60000);
  parts.push(minutes < 1 ? "<1m" : `${minutes}m`);
  return parts.join(" · ");
}

function recordToolSuccess(session, target, event) {
  const turn = session.turn;
  const kind = target.commandKinds.get(event.tool_use_id);
  target.commandKinds.delete(event.tool_use_id);
  target.failureStreak = 0;
  if (turn && ["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(event.tool_name)) {
    turn.edits += 1;
    const filePath = event.tool_input && (event.tool_input.file_path || event.tool_input.notebook_path);
    if (filePath) turn.files.add(String(filePath));
  }
  if (turn && ["Bash", "PowerShell"].includes(event.tool_name)) turn.commands += 1;
  if (kind === "testing") {
    if (turn) turn.testsPassed += 1;
    setMoment(target, "test-pass", "thinking");
    return;
  }
  if (kind === "git" && /\bgit\s+push\b|\bgit\s+commit\b/i.test(String(event.tool_input && event.tool_input.command))) {
    setMoment(target, "fireworks", "thinking");
    return;
  }
  setSteady(target, "thinking");
}

function recordToolFailure(session, target, event) {
  const kind = target.commandKinds.get(event.tool_use_id);
  target.commandKinds.delete(event.tool_use_id);
  target.failureStreak += 1;
  if (kind === "testing") {
    if (session.turn) session.turn.testsFailed += 1;
    setMoment(target, "test-fail", "thinking");
    return;
  }
  setMoment(target, target.failureStreak >= dizzyFailureCount ? "dizzy" : "failed", "thinking");
}

function applyEvent(event) {
  const eventName = event.hook_event_name;
  if (!eventName) return;

  if (eventName === "SessionEnd") {
    sessions.delete(event.session_id || "unknown");
    return;
  }

  const session = getSession(event);
  const fromAgent = Boolean(event.agent_id) && !["SubagentStart", "SubagentStop"].includes(eventName);
  const target = fromAgent ? getAgent(session, event) : session;
  if (eventName !== "Notification") lastActivityAt = Date.now();

  switch (eventName) {
    case "SessionStart":
      setMoment(session, "session-start", "idle");
      session.agents.clear();
      break;
    case "UserPromptSubmit":
      setSteady(session, "thinking", "");
      session.turn = newTurn();
      session.summary = "";
      session.failureStreak = 0;
      break;
    case "PreToolUse":
      // A subagent handing back its report is done, even before SubagentStop arrives
      if (fromAgent && event.tool_name === "SubagentHandback") {
        finishAgent(target);
        break;
      }
      setSteady(target, toolState(event.tool_name, event.tool_input), toolDetail(event.tool_name, event.tool_input));
      if (event.tool_use_id) target.commandKinds.set(event.tool_use_id, target.state);
      break;
    case "PostToolUse":
      recordToolSuccess(session, target, event);
      // A tool that ran was approved, so clear any permission prompt
      if (fromAgent && session.state === "permission") setSteady(session, "thinking");
      break;
    case "PostToolBatch":
      if (target.state !== "permission") setSteady(target, "thinking");
      break;
    case "PostToolUseFailure":
      recordToolFailure(session, target, event);
      break;
    case "PermissionRequest":
      setSteady(session, "permission", event.tool_name || "");
      break;
    case "PermissionDenied":
      setMoment(target, "failed", "thinking");
      break;
    case "Notification": {
      const notificationType = event.notification_type || "";
      if (notificationType === "permission_prompt") setSteady(session, "permission", session.detail);
      else if (["idle_prompt", "elicitation_dialog", "elicitation_url_dialog", "agent_needs_input"].includes(notificationType)) setSteady(session, "waiting", "");
      break;
    }
    case "Elicitation":
      setSteady(session, "waiting", event.mcp_server_name || "");
      break;
    case "ElicitationResult":
      setSteady(session, "thinking", "");
      break;
    case "PreCompact":
      setSteady(session, "compacting", "");
      break;
    case "PostCompact":
      setSteady(session, "thinking", "");
      break;
    case "PostModelSwitch":
      setMoment(session, "model-switch");
      session.detail = event.to_model || "";
      break;
    case "TaskCompleted":
      setMoment(target, "task-done");
      break;
    case "Stop":
      session.summary = turnSummary(session.turn);
      session.turn = null;
      setMoment(session, "finished", "idle");
      session.detail = "";
      for (const agent of session.agents.values()) if (!agent.removeAt) agent.removeAt = Date.now();
      break;
    case "StopFailure":
      setSteady(session, "api-error", event.error_type || "");
      session.turn = null;
      break;
    case "Interrupt":
      setMoment(session, "interrupted", "idle");
      session.detail = "";
      session.turn = null;
      session.agents.clear();
      break;
    case "SubagentStart":
      getAgent(session, event);
      break;
    case "SubagentStop": {
      const agent = session.agents.get(event.agent_id);
      if (agent) finishAgent(agent);
      break;
    }
    default:
      break;
  }
}

function currentState(entity, now) {
  if (entity.momentState && now < entity.momentUntil) return entity.momentState;
  return entity.state;
}

// Applies the hold time: a new look waits until the old one has been up long enough
function shownState(entity, now) {
  const wanted = currentState(entity, now);
  if (wanted !== entity.shownState && (cutStates.has(wanted) || entity.shownState === null || now - entity.shownSince >= holdMilliseconds)) {
    entity.shownState = wanted;
    entity.shownSince = now;
  }
  return entity.shownState;
}

function snapshot() {
  const now = Date.now();
  const result = [];
  for (const [sessionId, session] of sessions) {
    if (now - session.updatedAt > staleSessionMilliseconds) {
      sessions.delete(sessionId);
      continue;
    }
    const agents = [];
    for (const [agentId, agent] of session.agents) {
      if (agent.removeAt && now >= agent.removeAt) {
        session.agents.delete(agentId);
        continue;
      }
      agents.push({ id: agent.id, type: agent.type, state: shownState(agent, now), detail: agent.detail });
    }
    const state = shownState(session, now);
    const modifiers = [];
    if (session.turn && workingStates.has(state) && now - session.turn.startedAt > longTurnMilliseconds) modifiers.push("sweat");
    result.push({
      id: session.id,
      project: session.project,
      state,
      detail: session.detail,
      summary: session.summary,
      modifiers,
      updatedAt: session.updatedAt,
      agents,
    });
  }
  return { now, lastActivityAt, weather, sessions: result };
}

// Weather from Open-Meteo, only when a location is set in config.json
let weather = null;
const weatherRefreshMilliseconds = 15 * 60 * 1000;

function weatherKind(code) {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly-cloudy";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return "cloudy";
}

// Asks the Windows location service, rounded to about a kilometer since weather needs no more
let deviceLocation = null;
let deviceLocationCheckedAt = 0;
const deviceLocationRefreshMilliseconds = 6 * 60 * 60 * 1000;
const locationScript = [
  "Add-Type -AssemblyName System.Device",
  "$watcher = New-Object System.Device.Location.GeoCoordinateWatcher",
  "[void]$watcher.TryStart($false, [TimeSpan]::FromSeconds(10))",
  "$deadline = (Get-Date).AddSeconds(15)",
  "while ($watcher.Status -ne 'Ready' -and (Get-Date) -lt $deadline -and $watcher.Permission -ne 'Denied') { Start-Sleep -Milliseconds 300 }",
  "$location = $watcher.Position.Location",
  "if (-not $location.IsUnknown) { [string]::Format([cultureinfo]::InvariantCulture, '{0:F2},{1:F2}', $location.Latitude, $location.Longitude) }",
].join("; ");

function locateDevice() {
  return new Promise((resolve) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", locationScript], { timeout: 30000, windowsHide: true }, (error, output) => {
      const match = !error && /(-?\d+\.\d+),(-?\d+\.\d+)/.exec(String(output));
      resolve(match ? { latitude: Number(match[1]), longitude: Number(match[2]) } : null);
    });
  });
}

async function weatherLocation() {
  const latitude = Number(config.latitude);
  const longitude = Number(config.longitude);
  if (config.latitude !== null && config.latitude !== undefined && Number.isFinite(latitude) && Number.isFinite(longitude)) return { latitude, longitude };
  if (config.useDeviceLocation === false) return null;
  if (!deviceLocation || Date.now() - deviceLocationCheckedAt > deviceLocationRefreshMilliseconds) {
    deviceLocationCheckedAt = Date.now();
    deviceLocation = (await locateDevice()) || deviceLocation;
  }
  return deviceLocation;
}

async function refreshWeather() {
  const location = await weatherLocation();
  if (!location) return;
  const { latitude, longitude } = location;
  const unit = config.temperatureUnit === "celsius" ? "celsius" : "fahrenheit";
  const address = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,is_day&temperature_unit=${unit}`;
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(10000) });
    const body = await response.json();
    const current = body.current || {};
    weather = {
      kind: weatherKind(Number(current.weather_code)),
      isDay: current.is_day === 1,
      temperature: Math.round(Number(current.temperature_2m)),
      unit: unit === "celsius" ? "C" : "F",
    };
  } catch (error) {
    console.error(`Weather update failed: ${error.message}`);
  }
}

refreshWeather();
setInterval(refreshWeather, weatherRefreshMilliseconds);

function broadcast() {
  const message = `data: ${JSON.stringify(snapshot())}\n\n`;
  for (const response of listeners) response.write(message);
}

// Moments expire on their own, so push a fresh state now and then
setInterval(broadcast, 500);

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function handleRequest(request, response) {
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    response.end();
    return;
  }

  if (request.method === "POST" && request.url === "/event") {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) request.destroy();
    });
    request.on("end", () => {
      try {
        applyEvent(JSON.parse(body));
        broadcast();
        sendJson(response, 200, {});
      } catch {
        sendJson(response, 400, { error: "bad json" });
      }
    });
    return;
  }

  if (request.method === "GET" && request.url === "/state") {
    sendJson(response, 200, snapshot());
    return;
  }

  if (request.method === "GET" && request.url === "/events") {
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "Connection": "keep-alive",
      "Access-Control-Allow-Origin": "*",
    });
    response.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    listeners.add(response);
    request.on("close", () => listeners.delete(response));
    return;
  }

  sendJson(response, 404, { error: "not found" });
}

for (const host of hosts) {
  const server = http.createServer(handleRequest);
  server.on("error", (error) => {
    if (host === "::1") return; // no IPv6 loopback on this machine is fine
    console.error(`Relay could not start on ${host}:${port}: ${error.message}`);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log(`Claude crab relay listening on http://${host === "::1" ? "[::1]" : host}:${port}`);
  });
}
