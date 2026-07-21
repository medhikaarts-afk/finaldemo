const mongoose = require('mongoose');
mongoose.connect('mongodb://127.0.0.1:27017/salon')
  .then(async () => {
    const db = mongoose.connection.db;
    const result = await db.collection('staff').updateMany(
      { name: { $in: ['balaji', 'sai', 'Deepak '] } },
      { $set: { gender: 'male' } }
    );
    console.log(result.modifiedCount + ' documents updated.');
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
