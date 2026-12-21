// Reads Claude Code state from the local relay and draws the matching crab scene.
const relayAddress = "http://localhost:47821";
const maximumHelperSlots = 4;
const helperSpacing = 16;
const helperStartX = 58;
const dozeAfterMilliseconds = 10 * 60 * 1000;
const captionMilliseconds = 14000;

// A few one-liners per state; the shown one changes every 14 seconds
const captions = {
  "thinking": ["Thinking…", "Mulling it over", "Connecting dots", "Hmm…"],
  "reading": ["Reading", "Digging through code", "Looking around", "Studying up"],
  "editing": ["Editing", "Writing code", "Making changes", "Tap tap tap"],
  "terminal": ["Running a command", "At the terminal", "Shell time"],
  "web": ["Searching the web", "Browsing", "Looking it up"],
  "planning": ["Planning", "Making a list", "Mapping it out"],
  "connector": ["Using a connector", "Calling a service", "Plugged in"],
  "testing": ["Running tests", "Testing…", "Fingers crossed"],
  "git": ["Committing", "Pushing code", "Saving progress"],
  "installing": ["Installing", "Unboxing packages", "Adding a dependency"],
  "shipping": ["Deploying", "Launching", "Shipping it"],
  "permission": ["Needs your OK", "Permission?", "Your call"],
  "waiting": ["Your turn", "Waiting for you", "Over to you"],
  "failed": ["Oops", "That didn't work", "Hit a snag"],
  "test-fail": ["Tests failed", "Red tests", "Back to it"],
  "test-pass": ["Tests passed!", "All green", "Nailed it"],
  "fireworks": ["Pushed!", "Committed!", "Code saved"],
  "dizzy": ["Rough patch", "Errors everywhere", "Dizzy…"],
  "api-error": ["API error", "Knocked over", "Connection trouble"],
  "interrupted": ["Stopped", "Interrupted", "Whoa!"],
  "session-start": ["Hello!", "New session", "Ready to go"],
  "compacting": ["Tidying memory", "Compacting", "Making room"],
  "model-switch": ["New model", "Swapping hats", "Model switch"],
  "task-done": ["Task done!", "Checked off", "One down"],
  "finished": ["Done!", "All finished", "Wrapped up"],
};
const idleCaptions = {
  dozing: ["Zzz…", "Napping", "Dreaming of code"],
  night: ["Night owl", "Up late", "Quiet night"],
  rested: ["Idle", "Hanging out", "Ready when you are"],
};
const weatherCaptions = {
  "clear": "Sunny out", "partly-cloudy": "A few clouds", "cloudy": "Cloudy day",
  "rain": "Rainy day", "snow": "Snow day", "storm": "Stormy", "fog": "Foggy out",
};
const weatherWords = {
  "clear": "clear", "partly-cloudy": "partly cloudy", "cloudy": "cloudy",
  "rain": "rain", "snow": "snow", "storm": "storm", "fog": "fog",
};

// Sessions that need you come first, then the most recently active
const statePriority = { "permission": 0, "waiting": 1, "api-error": 2 };

const helperCrab =
  '<path class="crab" d="M3 0h18v9H3z"/>' +
  '<path class="crab legs" d="M5 9h1v4H5zM8 9h1v4H8zM15 9h1v4h-1zM18 9h1v4h-1z"/>' +
  '<path class="crab arm-left" d="M0 4h3v3H0z"/>' +
  '<path class="crab arm-right" d="M21 4h3v3h-3z"/>' +
  '<path class="eyes" d="M7 3h2v2H7zM15 3h2v2h-2z"/>';

// Small item each helper holds, so you can tell what it's doing
const helperProps = {
  "reading": '<g class="helper-prop"><path fill="#cfd3da" d="M25 -2h5v1h-5zM24 -1h1v4h-1zM30 -1h1v4h-1zM25 3h5v1h-5z"/></g>',
  "editing": '<path fill="#3a3f4b" d="M0 11h24v2H0z"/>',
  "terminal": '<path fill="#05070a" d="M25 -1h7v6h-7z"/><path fill="#7ee787" d="M26 1h2v1h-2z"/>',
  "web": '<path fill="#2f3640" d="M6 2h4v4H6zM14 2h4v4h-4zM10 3h4v1h-4z"/>',
  "planning": '<path fill="#426BFC" d="M25 -1h7v7h-7z"/><path fill="#E5EBFF" d="M26 1h5v1h-5zM26 3h4v1h-4z"/>',
  "connector": '<path fill="#FFBF00" d="M25 1h1v1h-1zM27 3h1v1h-1z"/>',
  "testing": '<path fill="#9aa4b1" d="M25 0h5v8h-5z"/><path fill="#7ee787" d="M26 4h3v3h-3z"/>',
  "task-done": '<path fill="#26A58A" d="M25 -2h2v2h-2zM27 0h2v2h-2zM29 -2h2v2h-2zM31 -4h2v2h-2z"/>',
  "test-pass": '<path fill="#26A58A" d="M25 -2h2v2h-2zM27 0h2v2h-2zM29 -2h2v2h-2zM31 -4h2v2h-2z"/>',
  "handoff": '<path fill="#c99a5b" d="M-9 2h7v8h-7z"/><path fill="#8a6a3c" d="M-6 2h1v8h-1z"/>',
  "failed": '<path fill="#8b949e" d="M24 -5h3v3h-3z"/>',
  "test-fail": '<path fill="#8b949e" d="M24 -5h3v3h-3z"/>',
  "dizzy": '<path fill="#FFBF00" d="M11 -5h1v3h-1zM10 -4h3v1h-3z"/>',
};

function helperHat(agentType) {
  const type = (agentType || "").toLowerCase();
  if (type === "explore") return '<path class="helper-hat-explore" d="M5 -2h14v2H5z"/>';
  if (type === "plan") return '<path class="helper-hat-plan" d="M5 -2h14v2H5zM19 -1h4v1h-4z"/>';
  return '<path class="helper-hat-general" d="M5 -3h14v3H5zM3 0h18v1H3z"/>';
}

function helperMarkup(agent, slotIndex) {
  const x = helperStartX + helperSpacing * slotIndex;
  const prop = helperProps[agent.state] || "";
  return (
    `<g class="place" transform="translate(${x} 24.5) scale(.5)">` +
    `<g class="helper helper-${agent.state}"><g class="helper-body">${helperCrab}${helperHat(agent.type)}${prop}</g></g>` +
    "</g>"
  );
}

function moreBadgeMarkup(hiddenCount, slotIndex) {
  const x = helperStartX + helperSpacing * slotIndex;
  return (
    `<path class="more-badge" d="M${x} 21h13v9h-13z"/>` +
    `<text class="more-text" x="${x + 6.5}" y="28" text-anchor="middle">+${hiddenCount}</text>`
  );
}

function buildScene(mainState, agents, context) {
  currentModifiers = context.modifiers || [];
  const markup = [];
  let slotCount = 0;
  if (agents.length > 0) {
    const fitsAll = agents.length <= maximumHelperSlots;
    const shownAgents = fitsAll ? agents : agents.slice(0, maximumHelperSlots - 1);
    shownAgents.forEach((agent, slotIndex) => markup.push(helperMarkup(agent, slotIndex)));
    slotCount = shownAgents.length;
    if (!fitsAll) {
      markup.push(moreBadgeMarkup(agents.length - shownAgents.length, slotCount));
      slotCount += 1;
    }
  }
  const width = slotCount > 0 ? helperStartX + helperSpacing * slotCount : sceneWidth;
  const ground = `<path class="ground" d="M0 ${groundRow}h${width}v1H0z"/>`;
  return { width, markup: ground + sceneMarkupFor(mainState, context) + markup.join("") };
}

function pickSession(sessions) {
  if (!sessions || sessions.length === 0) return null;
  return [...sessions].sort((first, second) => {
    const firstPriority = statePriority[first.state] ?? 9;
    const secondPriority = statePriority[second.state] ?? 9;
    if (firstPriority !== secondPriority) return firstPriority - secondPriority;
    return second.updatedAt - first.updatedAt;
  })[0];
}

function rotatingCaption(list) {
  if (!list || list.length === 0) return "";
  return list[Math.floor(Date.now() / captionMilliseconds) % list.length];
}

function idleContext(snapshot) {
  const idleFor = snapshot ? Date.now() - (snapshot.lastActivityAt || Date.now()) : 0;
  const hour = new Date().getHours();
  return {
    mood: idleFor > dozeAfterMilliseconds ? "dozing" : "rested",
    night: hour < 5,
    weather: snapshot && snapshot.weather ? snapshot.weather : null,
    idleFor,
    modifiers: [],
  };
}

function idleText(context) {
  let caption = rotatingCaption(idleCaptions[context.mood]);
  if (context.mood === "rested" && context.night) caption = rotatingCaption(idleCaptions.night);
  else if (context.mood === "rested" && context.weather && Math.floor(Date.now() / captionMilliseconds) % 2 === 1) {
    caption = weatherCaptions[context.weather.kind] || caption;
  }
  const detailParts = [];
  if (context.weather) detailParts.push(`${context.weather.temperature}°${context.weather.unit} ${weatherWords[context.weather.kind] || ""}`.trim());
  const minutes = Math.floor(context.idleFor / 60000);
  if (minutes >= 1) detailParts.push(minutes >= 60 ? `idle ${Math.floor(minutes / 60)}h ${minutes % 60}m` : `idle ${minutes}m`);
  return { caption, detail: detailParts.join(" · ") };
}

const sceneElement = document.getElementById("scene");
const captionElement = document.getElementById("caption");
const detailElement = document.getElementById("detail");
let lastSceneSignature = "";

// Scenes step through set poses, one per frame the keyboard actually shows
let poseCount = 0;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function applyPose() {
  const pose = reducedMotion.matches ? 0 : poseCount;
  for (const [length, name] of [[2, "two"], [4, "four"], [8, "eight"]]) {
    sceneElement.dataset[name] = String(pose % length);
    sceneElement.style.setProperty(`--${name}`, String(pose % length));
  }
}

function poseMilliseconds() {
  const cap = typeof iCUE !== "undefined" && iCUE && iCUE.fpsLimit ? iCUE.fpsLimit : 2;
  return Math.min(1000, Math.max(250, 1000 / cap));
}

function stepPose() {
  poseCount += 1;
  applyPose();
  setTimeout(stepPose, poseMilliseconds());
}

function render(mainState, agents, context, captionText, detailText) {
  // Only redraw when something changed, so poses don't restart every update
  const idleKey = mainState === "idle" ? `${context.mood}:${context.night}:${context.weather ? context.weather.kind + context.weather.isDay : ""}` : "";
  const signature = [
    mainState,
    idleKey,
    (context.modifiers || []).join(","),
    agents.map((agent) => `${agent.id}:${agent.state}:${agent.type}`).join(","),
  ].join("|");
  if (signature !== lastSceneSignature) {
    const scene = buildScene(mainState, agents, context);
    sceneElement.setAttribute("viewBox", `0 0 ${scene.width} ${sceneHeight}`);
    sceneElement.innerHTML = scene.markup;
    lastSceneSignature = signature;
    // One-off moments like the task-done jump start from their first pose
    poseCount = 0;
    applyPose();
  }
  // Skip unchanged text so the page doesn't redo layout twice a second
  if (captionElement.textContent !== captionText) captionElement.textContent = captionText;
  if (detailElement.textContent !== detailText) detailElement.textContent = detailText;
}

function showSnapshot(snapshot) {
  const sessions = snapshot.sessions || [];
  const session = pickSession(sessions);
  const otherSessions = Math.max(0, sessions.length - 1);

  if (!session || session.state === "idle") {
    const context = idleContext(snapshot);
    const text = idleText(context);
    render("idle", session ? session.agents || [] : [], context, text.caption, text.detail);
    return;
  }

  const context = { modifiers: session.modifiers || [] };
  const caption = rotatingCaption(captions[session.state]) || session.state;
  let detailParts = [session.detail, session.project];
  if (session.state === "finished" && session.summary) detailParts = [session.summary];
  if ((context.modifiers || []).includes("sweat")) detailParts.push("long one");
  if (otherSessions > 0) detailParts.push(`+${otherSessions} more`);
  render(session.state, session.agents || [], context, caption, detailParts.filter(Boolean).join(" · "));
}

function showOffline() {
  const context = idleContext(null);
  render("idle", [], context, "Relay offline", "");
}

let lastMessageTime = 0;

function connect() {
  const source = new EventSource(`${relayAddress}/events`);
  source.onmessage = (message) => {
    lastMessageTime = Date.now();
    try {
      showSnapshot(JSON.parse(message.data));
    } catch {
      showOffline();
    }
  };
  source.onerror = () => {
    if (source.readyState === EventSource.CLOSED) setTimeout(connect, 3000);
  };
}

// The relay sends every half second, so a long gap means it stopped
setInterval(() => {
  if (Date.now() - lastMessageTime > 3000) showOffline();
}, 1000);

// Counts frames the browser actually draws, to compare with iCUE's cap
const frameRateElement = document.getElementById("frame-rate");
let frameRateRunning = false;
let framesThisSecond = 0;
let secondStartTime = 0;

function frameRateCap() {
  return typeof iCUE !== "undefined" && iCUE && iCUE.fpsLimit ? iCUE.fpsLimit : "?";
}

function countFrame(timestamp) {
  if (!frameRateRunning) return;
  if (!secondStartTime) secondStartTime = timestamp;
  framesThisSecond += 1;
  if (timestamp - secondStartTime >= 1000) {
    const framesPerSecond = Math.round((framesThisSecond * 1000) / (timestamp - secondStartTime));
    frameRateElement.textContent = `${framesPerSecond} fps · cap ${frameRateCap()}`;
    framesThisSecond = 0;
    secondStartTime = timestamp;
  }
  requestAnimationFrame(countFrame);
}

function setFrameRateCounter(visible) {
  frameRateElement.hidden = !visible;
  if (visible && !frameRateRunning) {
    frameRateRunning = true;
    framesThisSecond = 0;
    secondStartTime = 0;
    // Stays on screen even if no frames get counted, which is a clue in itself
    frameRateElement.textContent = `measuring · cap ${frameRateCap()}`;
    requestAnimationFrame(countFrame);
  } else if (!visible) {
    frameRateRunning = false;
  }
}

function applyProperties() {
  if (typeof crabColor !== "undefined" && crabColor) {
    document.getElementById("screen").style.setProperty("--crab", crabColor);
  }
  // iCUE may hand over the key, the label or a true/false, so accept any of them
  const counterSetting = typeof showFrameRate === "undefined" ? "" : String(showFrameRate).toLowerCase();
  const counterOn = ["on", "true", "1"].includes(counterSetting);
  const testingOutsideIcue = new URLSearchParams(location.search).has("frameRate");
  setFrameRateCounter(counterOn || testingOutsideIcue);
}

let started = false;
function start() {
  if (started) return;
  started = true;
  applyProperties();
  showOffline();
  connect();
  setTimeout(stepPose, poseMilliseconds());
}

icueEvents = {
  onICUEInitialized: start,
  onDataUpdated: applyProperties,
};

// Also run outside iCUE, like in a normal browser for testing
if (typeof iCUE_initialized === "undefined" || iCUE_initialized) start();
