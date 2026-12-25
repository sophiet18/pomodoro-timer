// Browsers slow down timers in hidden tabs. A worker keeps ticking on time.
setInterval(() => postMessage("tick"), 250);
