const { createClient } = require("redis");
const Queue = require("bull"); // Import Queue directly

// const redisClient = createClient({
//   url: process.env.REDIS_URL,
//   // Needed for Upstash (rediss://) — harmless for local redis://
//   socket: {
//     tls: process.env.REDIS_URL?.startsWith('rediss://'),
//     rejectUnauthorized: false,
//   },
// })

const redisClient = createClient({
  url: process.env.REDIS_URL,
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
const queueOpts = {
  redis: process.env.REDIS_URL,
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
