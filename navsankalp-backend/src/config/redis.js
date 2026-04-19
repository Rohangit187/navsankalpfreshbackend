const { createClient } = require("redis");
const Queue = require("bull");
const IORedis = require("ioredis");

const isTLS = process.env.REDIS_URL?.startsWith('rediss://');
const redisClient = createClient({
  url: process.env.REDIS_URL,
  socket: isTLS ? { tls: true, rejectUnauthorized: false } : undefined,
});

redisClient.on("error", (err) => console.error("Redis error:", err));
redisClient.on("connect", () => console.log("Redis connected"));

const connectRedis = async () => {
  try {
    await redisClient.connect();
  } catch (err) {
    console.error("Redis connection failed (non-fatal):", err.message);
  }
};

// ── Job queues ────────────────────────────────────────────
// Use createClient so ioredis retries silently on Upstash idle-disconnect
const makeIORedis = () => new IORedis(process.env.REDIS_URL, {
  tls: isTLS ? { rejectUnauthorized: false } : undefined,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  retryStrategy: (times) => Math.min(times * 200, 5000),
});

const queueOpts = {
  createClient: () => makeIORedis(),
  settings: { maxStalledCount: 0 },
};

const notificationQueue = new Queue("notifications", queueOpts);
const emailQueue        = new Queue("emails",        queueOpts);
const bookingQueue      = new Queue("bookings",      queueOpts);

// Prevent unhandled errors from crashing the process
[notificationQueue, emailQueue, bookingQueue].forEach(q => {
  q.on("error", (err) => console.error(`[Queue:${q.name}] error:`, err.message));
});

module.exports = {
  redisClient,
  connectRedis,
  notificationQueue,
  emailQueue,
  bookingQueue,
};
