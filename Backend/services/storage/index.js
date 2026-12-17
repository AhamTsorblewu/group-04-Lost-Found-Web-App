// The one place that decides where uploaded files live.
// STORAGE_DRIVER=local (default) or cloudinary. Every driver offers:
//
//   savePublic(file, folder)  -> public URL       (item photos)
//   savePrivate(file, folder) -> opaque key        (claim proof; never a public URL)
//   removePublic(url) / removePrivate(key)         (best effort, never throws)
//   sendPrivate(res, key)                          (send the file; check access BEFORE calling)
//
// `file` is a multer file that has passed middleware/upload.js (it has file.detected).

const driverName = require("../../config/settings").settings.storageDriver;

const drivers = {
  local: () => require("./local"),
  cloudinary: () => require("./cloudinary"),
};

if (!drivers[driverName]) {
  throw new Error(`Unknown STORAGE_DRIVER "${driverName}". Use: ${Object.keys(drivers).join(", ")}`);
}

const driver = drivers[driverName]();

module.exports = {
  ...driver,

  // Save several files; if any fails, remove the ones already saved and rethrow
  async savePublicMany(files, folder) {
    const urls = [];
    try {
      for (const file of files) urls.push(await driver.savePublic(file, folder));
      return urls;
    } catch (err) {
      await Promise.all(urls.map((u) => driver.removePublic(u)));
      throw err;
    }
  },

  async savePrivateMany(files, folder) {
    const keys = [];
    try {
      for (const file of files) keys.push(await driver.savePrivate(file, folder));
      return keys;
    } catch (err) {
      await Promise.all(keys.map((k) => driver.removePrivate(k)));
      throw err;
    }
  },

  removePublicMany: (urls) => Promise.all(urls.map((u) => driver.removePublic(u))),
  removePrivateMany: (keys) => Promise.all(keys.map((k) => driver.removePrivate(k))),
};
