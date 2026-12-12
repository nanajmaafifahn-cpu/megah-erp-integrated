const store = require('./store');

if (require.main === module) {
  const forceReset = process.argv.includes('--reset');
  if (forceReset) {
    const result = store.reset();
    console.log(`[SEED] ${result.message}`);
  } else {
    store.getState();
    console.log(`[SEED] Pure JS Store siap di ${store.STORE_PATH}`);
  }
}

module.exports = store;
