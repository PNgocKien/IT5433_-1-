const waitingListService = require("./waitingListService");

let timer = null;

function startTimeoutWorker(intervalMs = 30000) {
  if (timer) return timer;
  timer = setInterval(() => {
    waitingListService.processExpiredOffers().catch((err) => {
      console.error("[TimeoutWorker]", err);
    });
  }, intervalMs);
  if (timer.unref) timer.unref();
  return timer;
}

function stopTimeoutWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { startTimeoutWorker, stopTimeoutWorker };
