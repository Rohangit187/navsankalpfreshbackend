const mongoose = require('mongoose')

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,  // wait up to 10s to find a server
      socketTimeoutMS:          45000,  // wait up to 45s for a query to complete
      connectTimeoutMS:         10000,  // initial connection timeout
      maxPoolSize:              100,    // allow 100 concurrent connections (driver default max)
      minPoolSize:              5,      // keep 5 warm connections ready
      heartbeatFrequencyMS:     5000,   // check connection health every 5s
    })
    console.log(`MongoDB connected: ${conn.connection.host}`)
  } catch (err) {
    console.error('MongoDB connection error:', err.message)
    process.exit(1)
  }
}

module.exports = connectDB
