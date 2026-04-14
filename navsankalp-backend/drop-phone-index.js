require('dotenv').config()
const mongoose = require('mongoose')

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/test')
  .then(async () => {
    try {
      await mongoose.connection.collection('users').dropIndex('phone_1')
      console.log('✅ Dropped phone_1 index successfully')
    } catch (e) {
      if (e.code === 27) console.log('ℹ️  Index phone_1 does not exist — nothing to drop')
      else console.error('❌ Error:', e.message)
    }
    await mongoose.disconnect()
    process.exit(0)
  })
  .catch(e => { console.error('DB connect error:', e.message); process.exit(1) })
