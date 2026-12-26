/**
 * afterPack hook: removes unused Electron locales to reduce final size.
 * Keeps only en-US.pak
 */
const fs = require('fs');
const path = require('path');

exports.default = async function (context) {
  const appOutDir = context.appOutDir;
  const localesDir = path.join(appOutDir, 'locales');

  if (!fs.existsSync(localesDir)) {
    console.log('[afterPack] No locales directory found, skipping.');
    return;
  }

  const files = fs.readdirSync(localesDir);
  let removed = 0;

  for (const file of files) {
    if (file !== 'en-US.pak') {
      fs.unlinkSync(path.join(localesDir, file));
      removed++;
    }
  }

  console.log(`[afterPack] Removed ${removed} unused locale files. Kept en-US.pak only.`);
};
