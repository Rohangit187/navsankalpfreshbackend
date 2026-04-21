/**
 * Run once to seed the default pricing plan:
 *   node src/scripts/seedPlans.js
 */
require('dotenv').config()
const mongoose = require('mongoose')
const Plan     = require('../models/Plan')

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI)
  console.log('Connected to MongoDB')

  const existing = await Plan.countDocuments()
  if (existing > 0) {
    console.log(`${existing} plan(s) already exist — skipping seed.`)
    process.exit(0)
  }

  await Plan.create({
    name:            'Premium Listing',
    tagline:         'Everything you need to grow your business',
    originalPrice:   4999,
    discountedPrice: 1999,
    validityDays:    365,
    badge:           'Best Value',
    badgeColor:      '#ff6b00',
    order:           0,
    isActive:        true,
    features: [
      'Lifetime premium listing',
      'Appear in top search results',
      'Unlimited photo uploads',
      'Online booking management',
      'Call & message leads',
      'Analytics dashboard',
      'Admin-verified badge',
    ],
  })

  console.log('✅ Default plan created: Premium Listing @ ₹1999')
  process.exit(0)
}

seed().catch(err => { console.error(err); process.exit(1) })
