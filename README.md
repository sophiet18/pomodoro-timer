# Pomodoro Timer

A simple Pomodoro timer for phone and desktop. Plain HTML, CSS and JavaScript, with no build step and no account.

## Rules

- Focus for 25 minutes, then take a 5 minute break. Every fourth completed focus session earns a 15 minute break.
- Skipping a focus session does not count it.
- Session lengths can be set from 1 to 60 whole minutes.
- New lengths do not change a session already under way.
- A refresh keeps the timer going. The daily count resets at midnight.
- Everything is saved in the browser on that device only.

## Files

| File | What it does |
| --- | --- |
| `public/logic.js` | The timer rules. Start reading here. |
| `public/app.js` | Connects the rules to the buttons, dial and sound |
| `public/worker.js` | Keeps ticking when the tab is in the background |
| `public/index.html`, `public/style.css` | The page and its look |
| `test/logic.test.js` | Test cases for the rules |

## Run it

```sh
npm test
npx serve public
```

## Known limit

Phones can pause web pages when the screen is locked or you switch apps, so the chime may be late. The app keeps the screen on while the timer runs, where the browser allows it. The time shown is always correct when you return.
