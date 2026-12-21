// Pixel-art scenes on a 60 by 32 grid; the ground line sits on row 31.
const sceneWidth = 60;
const sceneHeight = 32;
const groundRow = 31;

// Set by the widget before building a scene, like ["sweat"] on long turns
let currentModifiers = [];

const eyeShapes = {
  open: "M7 3h2v2H7zM15 3h2v2h-2z",
  closed: "M6 4h3v1H6zM15 4h3v1h-3z",
  sleepy: "M7 4h2v1H7zM15 4h2v1h-2z",
  happy: "M7 3h2v1H7zM6 4h1v1H6zM9 4h1v1H9zM15 3h2v1h-2zM14 4h1v1h-1zM17 4h1v1h-1z",
  wide: "M7 2h2v3H7zM15 2h2v3h-2z",
  up: "M7 2h2v2H7zM15 2h2v2h-2z",
  left: "M6 3h2v2H6zM14 3h2v2h-2z",
  x: "M6 2h1v1H6zM9 2h1v1H9zM7 3h2v1H7zM6 4h1v1H6zM9 4h1v1H9zM14 2h1v1h-1zM17 2h1v1h-1zM15 3h2v1h-2zM14 4h1v1h-1zM17 4h1v1h-1z",
  spiral: "M6 2h3v1H6zM8 3h1v2H8zM6 4h2v1H6zM15 2h3v1h-3zM15 3h1v2h-1zM16 4h2v1h-2z",
  none: "",
};

// Clawd: 24 wide and 13 tall, body on top, claws at the sides, four legs
function crab(x, y, options = {}) {
  const eyes = eyeShapes[options.eyes || "open"];
  const sweat = currentModifiers.includes("sweat") ? '<path class="sweat" fill="#79c0ff" d="M1 -4h1v1H1zM0 -3h3v2H0z"/>' : "";
  const parts =
    '<path class="crab" d="M3 0h18v9H3z"/>' +
    '<path class="crab legs" d="M5 9h1v4H5zM8 9h1v4H8zM15 9h1v4h-1zM18 9h1v4h-1z"/>' +
    '<path class="crab arm-left" d="M0 4h3v3H0z"/>' +
    '<path class="crab arm-right" d="M21 4h3v3h-3z"/>' +
    (eyes ? `<path class="eyes" d="${eyes}"/>` : "") +
    (options.extra || "") +
    sweat;
  const flip = options.flip ? " scale(1 -1)" : "";
  const inner = `<g class="body">${parts}</g>`;
  const wrapped = options.wrapper ? `<g class="${options.wrapper}">${inner}</g>` : inner;
  return `<g class="place" transform="translate(${x} ${y})${flip}">${wrapped}</g>`;
}

function confetti() {
  const pieces = [[4, "#F56476"], [11, "#FFBF00"], [17, "#426BFC"], [42, "#26A58A"], [49, "#d2a8ff"], [55, "#FFBF00"], [24, "#F56476"], [37, "#79c0ff"]];
  return pieces.map(([x, color], index) => `<path class="confetti" style="--offset:${(index * 3) % 8}" fill="${color}" d="M${x} 0h2v1h-2z"/>`).join("");
}

function sparks(centerX, centerY, distance) {
  const colors = ["#FFBF00", "#F56476", "#426BFC", "#26A58A"];
  const directions = [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]];
  return directions
    .map(([directionX, directionY], index) =>
      `<path class="spark" style="--dx:${Math.round(directionX * distance)}px;--dy:${Math.round(directionY * distance)}px" fill="${colors[index % colors.length]}" d="M${centerX} ${centerY}h1v1h-1z"/>`)
    .join("");
}

const goggles = '<path fill="#79c0ff" d="M6 2h4v4H6zM14 2h4v4h-4z"/><path fill="#39404d" d="M10 3h4v1h-4zM7 3h2v2H7zM15 3h2v2h-2z"/>';
const binoculars = '<path fill="#2f3640" d="M6 2h4v4H6zM14 2h4v4h-4zM10 3h4v1h-4z"/><path fill="#9ad1ff" d="M7 3h1v1H7zM15 3h1v1h-1z"/>';
const sunglasses = '<path fill="#141413" d="M6 3h4v2H6zM14 3h4v2h-4zM10 3h4v1h-4z"/>';
const scarf = '<path fill="#D1345B" d="M3 7h18v1H3zM16 8h2v3h-2z"/>';

const sceneBuilders = {
  thinking: () =>
    crab(18, 18) +
    '<path class="step-1" fill="#e8e6df" d="M43 15h2v2h-2z"/>' +
    '<path class="step-2" fill="#e8e6df" d="M46 11h3v3h-3z"/>' +
    '<g class="step-3"><path fill="#e8e6df" d="M48 1h10v1H48zM47 2h12v6H47zM48 8h10v1H48z"/><path fill="#0d0f14" d="M49 4h2v2h-2zM52 4h2v2h-2zM55 4h2v2h-2z"/></g>',

  reading: () =>
    '<path fill="#f4f1ea" d="M5 21h9v10H5z"/><path fill="#9aa0aa" d="M6 23h7v1H6zM6 25h6v1H6zM6 27h7v1H6zM6 29h5v1H6z"/>' +
    crab(18, 18) +
    '<g class="magnifier"><path fill="#7fb3ff" fill-opacity=".35" d="M42 16h5v5h-5z"/><path fill="#cfd3da" d="M42 15h5v1h-5zM41 16h1v5h-1zM47 16h1v5h-1zM42 21h5v1h-5z"/><path fill="#a07850" d="M40 22h1v1h-1zM39 23h1v1h-1z"/></g>',

  editing: () =>
    crab(18, 18) +
    '<path fill="#3a3f4b" d="M15 27h30v4H15z"/><path fill="#6b7280" d="M16 28h3v1h-3zM21 28h3v1h-3zM26 28h8v1h-8zM36 28h3v1h-3zM41 28h3v1h-3z"/>' +
    '<path class="step-1" fill="#7ee787" d="M44 3h9v1h-9z"/>' +
    '<path class="step-2" fill="#79c0ff" d="M46 6h11v1H46z"/>' +
    '<path class="step-3" fill="#f0883e" d="M44 9h7v1h-7z"/>',

  terminal: () =>
    '<path fill="#39404d" d="M2 6h24v18H2zM12 24h4v7h-4z"/><path fill="#05070a" d="M3 7h22v16H3z"/>' +
    '<path class="step-1" fill="#8b949e" d="M5 9h10v1H5z"/>' +
    '<path class="step-2" fill="#8b949e" d="M5 11h14v1H5z"/>' +
    '<path class="step-3" fill="#8b949e" d="M5 13h8v1H5z"/>' +
    '<path fill="#7ee787" d="M5 17h1v1H5zM6 18h1v1H6zM5 19h1v1H5z"/><path class="cursor" fill="#7ee787" d="M8 19h2v1H8z"/>' +
    crab(33, 18, { eyes: "left" }),

  web: () =>
    '<path fill="#3b82f6" d="M51 2h5v1h-5zM50 3h7v5h-7zM51 8h5v1h-5z"/><path class="land" fill="#34d399" d="M51 4h2v1h-2zM53 5h2v1h-2zM51 6h1v1h-1z"/>' +
    crab(18, 18, { eyes: "none", extra: binoculars }),

  planning: () =>
    crab(16, 18) +
    '<path fill="#b98a52" d="M44 12h12v19H44z"/><path fill="#f4f1ea" d="M45 14h10v16H45z"/><path fill="#8b949e" d="M47 11h6v2h-6z"/>' +
    '<path fill="#c7cbd1" d="M46 16h1v1h-1zM46 20h1v1h-1zM46 24h1v1h-1z"/><path fill="#9aa0aa" d="M48 16h6v1h-6zM48 20h5v1h-5zM48 24h6v1h-6z"/>' +
    '<path class="step-1" fill="#26A58A" d="M46 16h1v1h-1z"/>' +
    '<path class="step-2" fill="#26A58A" d="M46 20h1v1h-1z"/>' +
    '<path class="step-3" fill="#26A58A" d="M46 24h1v1h-1z"/>',

  connector: () =>
    '<path fill="#6b7280" d="M0 24h17v1H0z"/><path fill="#9aa0aa" d="M16 22h3v4h-3z"/>' +
    '<path class="pulse" fill="#FFBF00" d="M0 24h2v1H0z"/><path class="pulse pulse-late" fill="#FFBF00" d="M0 24h2v1H0z"/>' +
    crab(18, 18) +
    '<path class="step-1" fill="#FFBF00" d="M45 17h1v1h-1z"/>' +
    '<path class="step-2" fill="#FFBF00" d="M47 14h1v1h-1z"/>' +
    '<path class="step-3" fill="#FFBF00" d="M44 12h1v1h-1z"/>',

  testing: () =>
    crab(16, 18, { eyes: "none", extra: goggles }) +
    '<path fill="#9aa4b1" d="M44 16h6v1h-6zM45 17h4v5h-4zM44 22h6v9h-6z"/><path fill="#7ee787" d="M45 25h4v5h-4z"/>' +
    '<path class="step-1" fill="#7ee787" d="M46 13h1v1h-1z"/>' +
    '<path class="step-2" fill="#7ee787" d="M48 10h1v1h-1z"/>' +
    '<path class="step-3" fill="#7ee787" d="M46 7h1v1h-1z"/>',

  git: () =>
    crab(16, 18, { eyes: "up" }) +
    '<g class="arrow"><path fill="#7ee787" d="M48 4h2v1h-2zM47 5h4v1h-4zM46 6h6v1h-6zM48 7h2v10h-2z"/></g>' +
    '<path fill="#6b7280" d="M48 18h2v13h-2z"/><path fill="#7ee787" d="M47 20h4v2h-4zM47 26h4v2h-4z"/>',

  installing: () =>
    crab(14, 18) +
    '<path fill="#c99a5b" d="M42 21h10v10H42z"/><path fill="#8a6a3c" d="M46 21h2v10h-2z"/>' +
    '<path class="lid" fill="#b0844c" d="M41 19h12v2H41z"/>' +
    '<path class="step-1" fill="#FFBF00" d="M40 16h1v1h-1z"/>' +
    '<path class="step-2" fill="#FFBF00" d="M53 15h1v1h-1z"/>' +
    '<path class="step-3" fill="#FFBF00" d="M47 13h1v1h-1z"/>',

  shipping: () =>
    crab(12, 18, { eyes: "up" }) +
    '<g class="rocket"><path fill="#e6e8ec" d="M46 6h3v1h-3zM45 7h5v10h-5z"/><path fill="#79c0ff" d="M46 9h3v2h-3z"/>' +
    '<path fill="#F56476" d="M44 14h1v4h-1zM50 14h1v4h-1z"/><path class="flame" fill="#FFBF00" d="M46 17h3v2h-3zM47 19h1v1h-1z"/></g>',

  permission: () =>
    '<path class="alarm" fill="#FFBF00" fill-opacity=".14" d="M0 0h60v32H0z"/>' +
    '<path class="exclaim" fill="#FFBF00" d="M29 2h2v10h-2zM29 14h2v2h-2z"/>' +
    crab(18, 18, { eyes: "wide" }),

  waiting: () =>
    '<g class="sign"><path fill="#a07850" d="M29 12h2v8h-2z"/><path fill="#f4f1ea" d="M23 1h14v11H23z"/>' +
    '<path fill="#18275C" d="M28 3h4v1h-4zM27 4h1v1h-1zM32 4h1v2h-1zM31 6h1v1h-1zM30 7h1v2h-1zM30 10h1v1h-1z"/></g>' +
    crab(18, 18),

  failed: () =>
    crab(18, 18, { eyes: "x" }) +
    '<path class="smoke" fill="#8b949e" d="M43 13h3v3h-3z"/>' +
    '<path class="cross" fill="#F56476" d="M50 4h1v1h-1zM54 4h1v1h-1zM51 5h1v1h-1zM53 5h1v1h-1zM52 6h1v1h-1zM51 7h1v1h-1zM53 7h1v1h-1zM50 8h1v1h-1zM54 8h1v1h-1z"/>',

  "test-fail": () =>
    crab(16, 18, { eyes: "x" }) +
    '<path class="step-1" fill="#79c0ff" d="M14 14h1v2h-1z"/><path class="step-2" fill="#79c0ff" d="M42 13h1v2h-1z"/>' +
    '<path class="cross" fill="#F56476" d="M45 5h2v2h-2zM53 5h2v2h-2zM47 7h2v2h-2zM51 7h2v2h-2zM49 9h2v2h-2zM47 11h2v2h-2zM51 11h2v2h-2zM45 13h2v2h-2zM53 13h2v2h-2z"/>',

  "test-pass": () =>
    crab(16, 18, { eyes: "happy" }) +
    '<path class="big-check" fill="#26A58A" d="M42 12h2v2h-2zM44 14h2v2h-2zM46 12h2v2h-2zM48 10h2v2h-2zM50 8h2v2h-2zM52 6h2v2h-2z"/>',

  fireworks: () => {
    const burst = (className, x, y, colors) =>
      `<g class="burst ${className}"><path fill="${colors[0]}" d="M${x} ${y}h1v1h-1z"/>` +
      [[0, -1], [0.7, -0.7], [1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7]]
        .map(([directionX, directionY], index) =>
          `<path class="ray" style="--dx:${Math.round(directionX * 6)}px;--dy:${Math.round(directionY * 6)}px" fill="${colors[index % 2]}" d="M${x} ${y}h1v1h-1z"/>`)
        .join("") +
      "</g>";
    return burst("burst-1", 12, 8, ["#F56476", "#FFBF00"]) + burst("burst-2", 47, 6, ["#79c0ff", "#d2a8ff"]) + crab(18, 18, { eyes: "up" });
  },

  dizzy: () =>
    crab(18, 18, { eyes: "spiral" }) +
    '<path class="star" fill="#FFBF00" d="M30 10h1v3h-1zM29 11h3v1h-3z"/>' +
    '<path class="star star-late" fill="#FFBF00" d="M30 10h1v3h-1zM29 11h3v1h-3z"/>',

  "api-error": () =>
    crab(18, 31, { flip: true }) +
    '<path class="star" fill="#FFBF00" d="M30 10h1v3h-1zM29 11h3v1h-3z"/>' +
    '<path class="star star-late" fill="#FFBF00" d="M30 10h1v3h-1zM29 11h3v1h-3z"/>',

  interrupted: () =>
    crab(18, 18, { eyes: "wide" }) +
    '<path class="lines" fill="#F56476" d="M14 20h2v1h-2zM15 17h1v2h-1zM44 20h2v1h-2zM44 17h1v2h-1zM29 13h2v2h-2z"/>',

  "session-start": () =>
    crab(18, 18, { wrapper: "rise" }) +
    '<path fill="#0d0f14" d="M0 31h60v1H0z"/>' +
    '<path class="step-1" fill="#c2a878" d="M16 29h1v1h-1zM43 28h1v1h-1z"/>' +
    '<path class="step-2" fill="#c2a878" d="M14 26h1v1h-1zM45 25h1v1h-1z"/>' +
    '<path class="step-3" fill="#c2a878" d="M13 22h1v1h-1zM46 21h1v1h-1z"/>',

  compacting: () =>
    crab(10, 18) +
    '<g class="pile"><path fill="#f4f1ea" d="M37 12h12v19H37z"/><path fill="#c7cbd1" d="M37 15h12v1H37zM37 19h12v1H37zM37 23h12v1H37zM37 27h12v1H37z"/></g>',

  "model-switch": () =>
    crab(18, 18) +
    '<g class="hat-old"><path fill="#1f2328" d="M24 9h12v8H24zM21 17h18v1H21z"/><path fill="#D1345B" d="M24 15h12v1H24z"/></g>' +
    '<g class="hat-new"><path fill="#426BFC" d="M24 13h12v5H24zM36 16h5v2h-5z"/><path fill="#E5EBFF" d="M29 12h2v1h-2z"/></g>',

  "task-done": () =>
    confetti() +
    crab(18, 18, { eyes: "happy" }) +
    sparks(30, 7, 10) +
    '<g class="badge"><path fill="#26A58A" d="M25 2h10v1H25zM24 3h12v9H24zM25 12h10v1H25z"/>' +
    '<path fill="#FFFFFF" d="M26 7h1v1h-1zM27 8h1v1h-1zM28 9h1v1h-1zM29 8h1v1h-1zM30 7h1v1h-1zM31 6h1v1h-1zM32 5h1v1h-1zM33 4h1v1h-1z"/></g>',

  finished: () => confetti() + crab(18, 18, { eyes: "happy" }),
};

// Idle mixes a mood (rested or dozing) with the sky: weather, sun or moon
function idleScene(context) {
  const { mood, night, weather } = context;
  const kind = weather ? weather.kind : "none";
  const dark = night || (weather && !weather.isDay);
  const layers = [];

  if (dark && ["clear", "partly-cloudy", "none"].includes(kind)) {
    layers.push('<path fill="#e8e6df" d="M7 2h3v1H7zM6 3h2v4H6zM7 7h3v1H7z"/>');
    layers.push('<path class="twinkle" fill="#e8e6df" d="M18 4h1v1h-1zM44 3h1v1h-1zM53 9h1v1h-1z"/>');
    layers.push('<path class="twinkle twinkle-late" fill="#e8e6df" d="M26 2h1v1h-1zM38 7h1v1h-1zM57 4h1v1h-1z"/>');
  } else if (!dark && ["clear", "partly-cloudy"].includes(kind)) {
    layers.push('<path fill="#FFBF00" d="M6 3h3v1H6zM5 4h5v3H5zM6 7h3v1H6z"/><path class="rays" fill="#FFBF00" d="M7 1h1v1H7zM7 9h1v1H7zM3 5h1v1H3zM11 5h1v1h-1zM4 2h1v1H4zM10 2h1v1h-1zM4 8h1v1H4zM10 8h1v1h-1z"/>');
  }

  const cloud = (x, y, color, offset) =>
    `<path class="cloud" style="--offset:${offset}" fill="${color}" d="M${x + 2} ${y}h5v1h-5zM${x} ${y + 1}h10v2h-10zM${x + 1} ${y + 3}h8v1h-8z"/>`;
  if (kind === "partly-cloudy") layers.push(cloud(38, 3, "#c7cbd1", 0));
  if (["cloudy", "rain", "snow"].includes(kind)) layers.push(cloud(4, 2, "#8b949e", 0) + cloud(24, 4, "#9aa0aa", 3) + cloud(44, 1, "#8b949e", 6));
  if (kind === "storm") layers.push(cloud(4, 2, "#4b5260", 0) + cloud(24, 3, "#565e6c", 3) + cloud(44, 1, "#4b5260", 6));

  const falling = (className, color, positions, size) =>
    positions.map((x, index) => `<path class="${className}" style="--offset:${(index * 3) % 8}" fill="${color}" d="M${x} 7h1v${size}h-1z"/>`).join("");
  if (kind === "rain" || kind === "storm") layers.push(falling("drop", "#79c0ff", [3, 7, 11, 14, 46, 49, 53, 57], 2));
  if (kind === "snow") layers.push(falling("flake", "#e6e8ec", [3, 8, 13, 19, 27, 34, 41, 47, 52, 57], 1));
  if (kind === "storm") layers.push('<path class="flash" fill="#e6e8ec" fill-opacity=".12" d="M0 0h60v32H0z"/><path class="bolt" fill="#FFBF00" d="M50 4h2v3h-2zM48 7h3v1h-3zM49 8h2v3h-2z"/>');
  if (kind === "fog") layers.push('<path class="fog" fill="#8b949e" fill-opacity=".35" d="M0 12h40v1H0zM14 17h46v1H14zM0 22h36v1H0z"/>');

  const umbrella = kind === "rain" || kind === "storm";
  const eyes = mood === "dozing" ? "closed" : night ? "sleepy" : "open";
  let extra = "";
  if (!dark && kind === "clear" && mood !== "dozing") extra = sunglasses;
  if (kind === "snow") extra += scarf;
  let markup = layers.join("") + crab(18, 19, { eyes, extra });
  if (umbrella) markup += '<path fill="#D1345B" d="M23 6h14v1H23zM19 7h22v1H19zM17 8h26v2H17z"/><path fill="#8b949e" d="M30 10h1v10h-1z"/>';
  if (mood === "dozing") {
    markup +=
      '<path class="snore" style="--offset:0" fill="#9aa0aa" d="M45 13h4v1h-4zM47 14h1v1h-1zM46 15h1v1h-1zM45 16h4v1h-4z"/>' +
      '<path class="snore" style="--offset:4" fill="#9aa0aa" d="M50 7h4v1h-4zM52 8h1v1h-1zM51 9h1v1h-1zM50 10h4v1h-4z"/>';
  }
  return `<g class="main-scene idle ${mood} weather-${kind}">${markup}</g>`;
}

function sceneMarkupFor(state, context) {
  if (state === "idle") return idleScene(context);
  const builder = sceneBuilders[state] || sceneBuilders.thinking;
  return `<g class="main-scene ${state}">${builder()}</g>`;
}
