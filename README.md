# Claude Corsair Widget

A pixel-art crab on your Corsair keyboard's screen that acts out what Claude Code is doing, with a mini crab for each subagent.

![Overview](docs/gifs/overview.gif)

## On the keyboard

![Crab napping on a Vanguard Air 99 screen](docs/on-the-keyboard.jpg)

Running on a Corsair Vanguard Air 99.

## What it shows

| | | |
|---|---|---|
| ![Thinking](docs/gifs/thinking.gif)<br>Thinking | ![Reading](docs/gifs/reading.gif)<br>Reading files | ![Editing](docs/gifs/editing.gif)<br>Editing files |
| ![Terminal](docs/gifs/terminal.gif)<br>Running a command | ![Web](docs/gifs/web.gif)<br>Searching the web | ![Planning](docs/gifs/planning.gif)<br>Updating the plan |
| ![Connector](docs/gifs/connector.gif)<br>Using a connector | ![Testing](docs/gifs/testing.gif)<br>Running tests | ![Tests passed](docs/gifs/test-pass.gif)<br>Tests passed |
| ![Tests failed](docs/gifs/test-fail.gif)<br>Tests failed | ![Git push](docs/gifs/git-push.gif)<br>Commit or push | ![Installing](docs/gifs/installing.gif)<br>Installing packages |
| ![Deploying](docs/gifs/deploying.gif)<br>Deploying | ![Permission](docs/gifs/permission.gif)<br>Needs your permission | ![Waiting](docs/gifs/waiting.gif)<br>Waiting for your reply |
| ![Dizzy](docs/gifs/dizzy.gif)<br>Three failures in a row | ![API error](docs/gifs/api-error.gif)<br>API error | ![Subagents](docs/gifs/subagents.gif)<br>Subagents at work |
| ![Session start](docs/gifs/session-start.gif)<br>Session starts | ![Compacting](docs/gifs/compacting.gif)<br>Compacting memory | ![Model switch](docs/gifs/model-switch.gif)<br>Switching models |
| ![Task done](docs/gifs/task-done.gif)<br>Task completed | ![Finished](docs/gifs/finished.gif)<br>Done, with a turn summary | ![Long turn](docs/gifs/long-turn.gif)<br>Turn running past 5 minutes |

### Idle: mood plus live weather

| | | |
|---|---|---|
| ![Sunny](docs/gifs/idle-sunny.gif)<br>Sunny | ![Rain](docs/gifs/idle-rain.gif)<br>Rain | ![Snow](docs/gifs/idle-snow.gif)<br>Snow |
| ![Storm](docs/gifs/idle-storm.gif)<br>Storm | ![Night](docs/gifs/idle-night.gif)<br>Clear night | ![Dozing](docs/gifs/dozing.gif)<br>Dozing after 10 idle minutes |

## How it works

- **Hooks:** Claude Code sends each event (prompt, tool call, subagent start and stop, permission prompt, stop) to a small local relay over HTTP.
- **Relay** (`relay/server.js`): tracks every session and subagent, and works out what to show.
  - It reads Bash commands to spot tests, git commits and pushes, installs, and deploys.
  - It holds each look for at least 3 seconds so quick tool calls don't flicker. Errors, questions and results cut in right away.
  - It counts edits, files, and test results for the turn summary.
- **Widget** (`widget/ClaudeCrab`): an iCUE web widget that draws the scene on the keyboard screen.
  - iCUE updates keyboard web widgets only 2 times a second, so each scene steps through set poses in time with the screen instead of moving smoothly.
- **Several sessions:** a session that needs you takes the screen first, then the most recently active one.

## Requirements

- Windows with iCUE 5.47 or later.
- A Corsair keyboard with a screen that supports iCUE widgets, like the Vanguard 96, Vanguard Pro 96 or Vanguard Air 99. Widgets only run when the keyboard is connected by USB.
- Node.js 18 or later.
- Claude Code (the command line tool or the desktop app).

## Setup

1. Start the relay and leave it running:
   ```
   node relay/server.js
   ```
2. Add the Claude Code hooks. This edits `~/.claude/settings.json`, backs it up first, and keeps your existing hooks:
   ```
   node relay/install-hooks.js
   ```
   To remove them later: `node relay/install-hooks.js --remove`
3. Package the widget with Corsair's widget tool:
   ```
   npm install -g icuewidget-cli
   cd widget
   icuewidget package ClaudeCrab
   ```
4. In iCUE, open the keyboard's widget list, click **+**, pick the `.icuewidget` file, and allow the localhost connection when asked.
5. Optional, start the relay at login with no window: put a shortcut to `relay/start-hidden.vbs` in your Startup folder (press Win+R and type `shell:startup`).

To try every scene without waiting for Claude, run `node relay/demo.js` while the relay is up.

## Weather

Idle scenes show live weather from [Open-Meteo](https://open-meteo.com/), which needs no API key. Settings are in `relay/config.json`:

- With no latitude and longitude set, the relay asks the Windows location service and rounds the position to about 1 km.
- To use a fixed spot instead, set `latitude` and `longitude`.
- To turn location off, set `useDeviceLocation` to `false`. With no location, idle scenes show only the sun or moon.
- `temperatureUnit` takes `fahrenheit` or `celsius`.

## Settings in iCUE

- **Crab color:** any color you like.
- **Frame rate counter:** shows how many frames per second the widget draws next to iCUE's cap. Useful for checking a new keyboard.

## Credits

Some ideas came from these MIT-licensed fan projects: the hold time, reading Bash commands, the turn summary and sweat on long turns from [crab-buddy](https://github.com/pvjbuilds/crab-buddy), and dozing and the rain umbrella from [clawd-pet-statusline](https://github.com/gusthanks/clawd-pet-statusline). No code or art was copied from either.

This is a fan project. It isn't made or endorsed by Anthropic or Corsair. Claude and the crab character belong to Anthropic, and iCUE and Vanguard are Corsair trademarks.

## License

MIT
