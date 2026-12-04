require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const { initializeAccess, bootstrapAdmin } = require('../src/auth/bootstrap');

async function main() {
  await connectDB();
  try {
    await initializeAccess();
    const created = await bootstrapAdmin({
      name: process.env.BOOTSTRAP_ADMIN_NAME,
      email: process.env.BOOTSTRAP_ADMIN_EMAIL,
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    });
    console.log(created ? 'Initial admin created. Change the temporary password at first sign-in.' : 'An active administrator already exists.');
  } finally {
    await mongoose.disconnect();
  }
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
