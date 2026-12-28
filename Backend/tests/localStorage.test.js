const fs = require("fs");
const path = require("path");
const driver = require("../services/storage");
const { PNG } = require("./helpers");

const file = { buffer: PNG, detected: { ext: ".png" } };
const onDisk = (url) => path.join(driver.publicDir, url.replace(/^\/uploads\//, ""));

describe("local storage addresses", () => {
  test("a saved photo is a site-relative path with no host or port", async () => {
    const url = await driver.savePublic(file, "items");
    expect(url).toMatch(/^\/uploads\/items\/[a-f0-9]{32}\.png$/);
    expect(fs.existsSync(onDisk(url))).toBe(true);
    await driver.removePublic(url);
  });

  test("removePublic deletes by path, and also reads the older form that carried a host", async () => {
    const relative = await driver.savePublic(file, "items");
    await driver.removePublic(relative);
    expect(fs.existsSync(onDisk(relative))).toBe(false);

    const legacy = await driver.savePublic(file, "items");
    await driver.removePublic(`http://localhost:3000${legacy}`);
    expect(fs.existsSync(onDisk(legacy))).toBe(false);

    const other = await driver.savePublic(file, "items");
    await driver.removePublic(`https://findit.example${other}`);
    expect(fs.existsSync(onDisk(other))).toBe(false);
  });

  test("removePublic ignores anything that is not one of its own files", async () => {
    const url = await driver.savePublic(file, "items");
    for (const bad of [
      "/uploads/items/../../etc/passwd",
      "/uploads/items/notahash.png",
      "https://res.cloudinary.com/demo/image/upload/findit/items/x.jpg",
      "",
      undefined,
    ]) {
      await expect(driver.removePublic(bad)).resolves.toBeUndefined();
    }
    expect(fs.existsSync(onDisk(url))).toBe(true);
    await driver.removePublic(url);
  });
});
