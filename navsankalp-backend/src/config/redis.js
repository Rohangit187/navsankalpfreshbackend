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
const notificationQueue = new Queue("notifications", process.env.REDIS_URL);
const emailQueue = new Queue("emails", process.env.REDIS_URL);
const bookingQueue = new Queue("bookings", process.env.REDIS_URL);

module.exports = {
  redisClient,
  connectRedis,
  notificationQueue,
  emailQueue,
  bookingQueue,
};
