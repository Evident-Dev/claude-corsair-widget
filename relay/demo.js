// Plays a sample session through every crab state, a few seconds each. Run it while the relay is up.
const relayUrl = "http://127.0.0.1:47821/event";
const sessionId = "demo-session";
const base = { session_id: sessionId, cwd: "C:/projects/crab-app" };

const steps = [
  ["Session starts", { hook_event_name: "SessionStart" }],
  ["Thinking", { hook_event_name: "UserPromptSubmit" }],
  ["Reading", { hook_event_name: "PreToolUse", tool_name: "Read", tool_input: { file_path: "C:/demo/server.js" } }],
  ["Editing", { hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: { file_path: "C:/demo/widget.js" } }],
  ["Running a command", { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "make build" } }],
  ["Web search", { hook_event_name: "PreToolUse", tool_name: "WebSearch", tool_input: { query: "pixel crabs" } }],
  ["Planning", { hook_event_name: "PreToolUse", tool_name: "TodoWrite", tool_input: {} }],
  ["Using a connector", { hook_event_name: "PreToolUse", tool_name: "mcp__slack__send_message", tool_input: {} }],
  ["Running tests", { hook_event_name: "PreToolUse", tool_use_id: "demo-test", tool_name: "Bash", tool_input: { command: "npm test" } }],
  ["Tests passed", { hook_event_name: "PostToolUse", tool_use_id: "demo-test", tool_name: "Bash", tool_input: { command: "npm test" } }],
  ["Running tests again", { hook_event_name: "PreToolUse", tool_use_id: "demo-test-2", tool_name: "Bash", tool_input: { command: "npm test" } }],
  ["Tests failed", { hook_event_name: "PostToolUseFailure", tool_use_id: "demo-test-2", tool_name: "Bash" }],
  ["Installing", { hook_event_name: "PreToolUse", tool_use_id: "demo-install", tool_name: "Bash", tool_input: { command: "npm install pixel-crab" } }],
  ["Deploying", { hook_event_name: "PreToolUse", tool_use_id: "demo-ship", tool_name: "Bash", tool_input: { command: "railway up" } }],
  ["Pushing", { hook_event_name: "PreToolUse", tool_use_id: "demo-push", tool_name: "Bash", tool_input: { command: "git push origin main" } }],
  ["Pushed (fireworks)", { hook_event_name: "PostToolUse", tool_use_id: "demo-push", tool_name: "Bash", tool_input: { command: "git push origin main" } }],
  ["Three failures (dizzy)", ["demo-fail-1", "demo-fail-2", "demo-fail-3"].flatMap((id) => [
    { hook_event_name: "PreToolUse", tool_use_id: id, tool_name: "Bash", tool_input: { command: "make build" } },
    { hook_event_name: "PostToolUseFailure", tool_use_id: id, tool_name: "Bash" },
  ])],
  ["Subagent joins (Explore)", [
    { hook_event_name: "PreToolUse", tool_name: "Agent", tool_input: {} },
    { hook_event_name: "SubagentStart", agent_id: "helper-1", agent_type: "Explore" },
  ]],
  ["Two more join (Plan, general)", [
    { hook_event_name: "PreToolUse", agent_id: "helper-1", agent_type: "Explore", tool_name: "Grep", tool_input: { pattern: "crab" } },
    { hook_event_name: "SubagentStart", agent_id: "helper-2", agent_type: "Plan" },
    { hook_event_name: "SubagentStart", agent_id: "helper-3", agent_type: "general-purpose" },
  ]],
  ["Helpers working", [
    { hook_event_name: "PreToolUse", agent_id: "helper-2", agent_type: "Plan", tool_name: "TodoWrite", tool_input: {} },
    { hook_event_name: "PreToolUse", agent_id: "helper-3", agent_type: "general-purpose", tool_name: "Edit", tool_input: { file_path: "C:/demo/a.js" } },
  ]],
  ["Busy crowd (+N badge)", [
    { hook_event_name: "SubagentStart", agent_id: "helper-4", agent_type: "Explore" },
    { hook_event_name: "SubagentStart", agent_id: "helper-5", agent_type: "general-purpose" },
    { hook_event_name: "SubagentStart", agent_id: "helper-6", agent_type: "Plan" },
  ]],
  ["Helpers hand back results", ["helper-1", "helper-2", "helper-3", "helper-4", "helper-5", "helper-6"].map((agentId) => ({ hook_event_name: "SubagentStop", agent_id: agentId }))],
  ["Task completed", { hook_event_name: "TaskCompleted" }],
  ["Compacting memory", { hook_event_name: "PreCompact" }],
  ["Switching models", { hook_event_name: "PostModelSwitch", from_model: "sonnet", to_model: "opus" }],
  ["Tool failed", [{ hook_event_name: "PostToolUse", tool_name: "Read" }, { hook_event_name: "PostToolUseFailure", tool_name: "Bash" }]],
  ["Needs your permission", { hook_event_name: "PermissionRequest", tool_name: "Bash", tool_input: { command: "rm -rf build" } }],
  ["Waiting for your reply", { hook_event_name: "Notification", notification_type: "idle_prompt" }],
  ["Interrupted", { hook_event_name: "Interrupt" }],
  ["API error", { hook_event_name: "StopFailure", error_type: "overloaded" }],
  ["Finished responding", [{ hook_event_name: "UserPromptSubmit" }, { hook_event_name: "Stop" }]],
  ["Idle", null],
];

async function send(event) {
  await fetch(relayUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...base, ...event }) });
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

(async () => {
  for (const [label, events] of steps) {
    console.log(`${new Date().toLocaleTimeString()}  ${label}`);
    for (const event of [].concat(events || [])) await send(event);
    // Keep the demo session the most recent one, so it stays on screen
    for (let tick = 0; tick < 5; tick += 1) {
      await pause(1000);
      if (!events) await send({ hook_event_name: "Notification", notification_type: "other" });
    }
  }
  await send({ hook_event_name: "SessionEnd" });
  console.log("Demo finished");
})();
