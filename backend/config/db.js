const store = require('../../database/store');

// Ensure auto-seed runs on startup
store.getState();
console.log(`[DB] Connected to Pure JS Store (${store.STORE_PATH})`);

module.exports = store;
