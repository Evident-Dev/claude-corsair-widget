// Adds (or with --remove, takes out) the hooks that send Claude Code events to the relay.
const fs = require("fs");
const os = require("os");
const path = require("path");

const port = Number(process.env.CLAUDE_CRAB_PORT || 47821);
const relayUrl = `http://127.0.0.1:${port}/event`;
const settingsPath = path.join(os.homedir(), ".claude", "settings.json");
const removing = process.argv.includes("--remove");

// Events that take a tool-name matcher get "*" so every tool counts
const toolEvents = ["PreToolUse", "PostToolUse", "PostToolUseFailure", "PermissionRequest", "PermissionDenied"];
const otherEvents = [
  "SessionStart",
  "SessionEnd",
  "UserPromptSubmit",
  "Notification",
  "Elicitation",
  "ElicitationResult",
  "PreCompact",
  "PostCompact",
  "PostModelSwitch",
  "TaskCompleted",
  "Stop",
  "StopFailure",
  "Interrupt",
  "SubagentStart",
  "SubagentStop",
];

function isCrabHook(hook) {
  return hook && hook.type === "http" && typeof hook.url === "string" && hook.url.endsWith(`:${port}/event`);
}

let settings = {};
if (fs.existsSync(settingsPath)) {
  const original = fs.readFileSync(settingsPath, "utf8");
  settings = JSON.parse(original);
  const backupPath = `${settingsPath}.before-claude-crab-${Date.now()}.json`;
  fs.writeFileSync(backupPath, original);
  console.log(`Backed up settings to ${backupPath}`);
}

settings.hooks = settings.hooks || {};

// Clear any earlier copy of these hooks first, so running this twice doesn't double up
for (const eventName of Object.keys(settings.hooks)) {
  const groups = settings.hooks[eventName];
  if (!Array.isArray(groups)) continue;
  const keptGroups = groups
    .map((group) => ({ ...group, hooks: (group.hooks || []).filter((hook) => !isCrabHook(hook)) }))
    .filter((group) => group.hooks.length > 0);
  if (keptGroups.length > 0) settings.hooks[eventName] = keptGroups;
  else delete settings.hooks[eventName];
}

if (!removing) {
  const crabHook = { type: "http", url: relayUrl, timeout: 2 };
  for (const eventName of toolEvents) {
    settings.hooks[eventName] = settings.hooks[eventName] || [];
    settings.hooks[eventName].push({ matcher: "*", hooks: [crabHook] });
  }
  for (const eventName of otherEvents) {
    settings.hooks[eventName] = settings.hooks[eventName] || [];
    settings.hooks[eventName].push({ hooks: [crabHook] });
  }
}

if (Object.keys(settings.hooks).length === 0) delete settings.hooks;

fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
console.log(removing ? "Removed Claude crab hooks." : `Added Claude crab hooks pointing at ${relayUrl}.`);
