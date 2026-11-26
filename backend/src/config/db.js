const mongoose = require('mongoose');
module.exports = async (uri = process.env.MONGO_URI) => {
  await mongoose.connect(uri);
  console.log('MongoDB connected');
};
