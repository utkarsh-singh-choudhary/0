require('dotenv').config();
const connectDB = require('../src/config/db');
const User = require('../src/models/User');

(async () => {
  await connectDB();
  const email = process.env.ADMIN_EMAIL || 'admin@helpdesk.com';
  if (await User.findOne({ email })) console.log('Admin already exists');
  else {
    await User.create({ name: 'Admin', email, password: process.env.ADMIN_PASSWORD || 'Admin@12345', role: 'admin' });
    console.log(`Admin created: ${email}`);
  }
  process.exit(0);
})();
