// The Cloudinary driver against a MOCKED Cloudinary SDK. This pins down exactly which calls the
// driver makes (resource type, public id, signed-link arguments, what it will delete). It cannot
// prove Cloudinary accepts them: run `npm run check-cloudinary` with a development account for that.
jest.mock("cloudinary", () => {
  const uploader = { upload_stream: jest.fn(), destroy: jest.fn() };
  const utils = { private_download_url: jest.fn() };
  return { v2: { config: jest.fn(), uploader, utils } };
});

const previousDriver = process.env.STORAGE_DRIVER;
process.env.CLOUDINARY_URL = "cloudinary://123456789012345:not-a-real-secret@demo-cloud";
process.env.STORAGE_DRIVER = "cloudinary";
const { v2: cloudinary } = require("cloudinary");
// The storage module: the Cloudinary driver plus the save-many helpers that wrap it
const driver = require("../services/storage");

afterAll(() => {
  process.env.STORAGE_DRIVER = previousDriver;
});

const file = (mime, ext) => ({ buffer: Buffer.from("x"), detected: { mime, ext } });
const png = () => file("image/png", ".png");
const pdf = () => file("application/pdf", ".pdf");

// Behaves like Cloudinary: public id = folder/public_id, format only for images
beforeEach(() => {
  jest.clearAllMocks();
  cloudinary.uploader.upload_stream.mockImplementation((options, done) => ({
    end: () =>
      done(null, {
        public_id: `${options.folder}/${options.public_id}`,
        resource_type: options.resource_type,
        format: options.resource_type === "raw" ? undefined : "png",
        secure_url: `https://res.cloudinary.com/demo-cloud/${options.resource_type}/${options.type}/v1/${options.folder}/${options.public_id}.png`,
      }),
  }));
  cloudinary.uploader.destroy.mockResolvedValue({ result: "ok" });
  cloudinary.utils.private_download_url.mockReturnValue("https://api.cloudinary.com/v1_1/demo-cloud/download?signed=1");
});

const lastUpload = () => cloudinary.uploader.upload_stream.mock.calls.at(-1)[0];
const response = () => {
  const res = { headers: {} };
  res.set = (name, value) => (res.headers[name] = value);
  res.redirect = (url) => (res.redirectedTo = url);
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (body) => (res.body = body);
  return res;
};

describe("uploads", () => {
  test("a public photo is a normal upload under findit/<folder> with a random id", async () => {
    const url = await driver.savePublic(png(), "items");
    expect(lastUpload()).toMatchObject({ folder: "findit/items", resource_type: "image", type: "upload" });
    expect(lastUpload().public_id).toMatch(/^[a-f0-9]{32}$/);
    expect(url).toMatch(/^https:\/\/res\.cloudinary\.com\//);
  });

  test("a private image is stored as 'authenticated' and the key never holds a URL", async () => {
    const key = await driver.savePrivate(png(), "proofs");
    expect(lastUpload()).toMatchObject({ folder: "findit/proofs", resource_type: "image", type: "authenticated" });
    expect(lastUpload().public_id).toMatch(/^[a-f0-9]{32}$/); // images: no extension in the id
    expect(key).toMatch(/^cloudinary:image:png:findit\/proofs\/[a-f0-9]{32}$/);
  });

  test("a private PDF is a 'raw' file whose public id carries the .pdf extension", async () => {
    const key = await driver.savePrivate(pdf(), "proofs");
    expect(lastUpload()).toMatchObject({ folder: "findit/proofs", resource_type: "raw", type: "authenticated" });
    expect(lastUpload().public_id).toMatch(/^[a-f0-9]{32}\.pdf$/);
    // the format is still in the key: the frontend uses it to show a PDF differently from an image
    expect(key).toMatch(/^cloudinary:raw:pdf:findit\/proofs\/[a-f0-9]{32}\.pdf$/);
  });

  test("several photos are uploaded, and the ones already saved are removed if a later one fails", async () => {
    const urls = await driver.savePublicMany([png(), png()], "items");
    expect(urls).toHaveLength(2);

    cloudinary.uploader.destroy.mockClear();
    cloudinary.uploader.upload_stream
      .mockImplementationOnce((options, done) => ({ end: () => done(null, { secure_url: "https://res.cloudinary.com/demo-cloud/image/upload/v1/findit/items/first.png" }) }))
      .mockImplementationOnce((options, done) => ({ end: () => done(new Error("upload failed")) }));
    await expect(driver.savePublicMany([png(), png()], "items")).rejects.toThrow("upload failed");
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("findit/items/first", { resource_type: "image" });
  });
});

describe("signed downloads of private files", () => {
  test("an image is requested by id and format, as 'authenticated', expiring in 5 minutes", async () => {
    const res = response();
    await driver.sendPrivate(res, "cloudinary:image:png:findit/proofs/abc");

    const [publicId, format, options] = cloudinary.utils.private_download_url.mock.calls[0];
    expect(publicId).toBe("findit/proofs/abc");
    expect(format).toBe("png");
    expect(options).toMatchObject({ resource_type: "image", type: "authenticated" });
    const secondsLeft = options.expires_at - Math.floor(Date.now() / 1000);
    expect(secondsLeft).toBeGreaterThan(290);
    expect(secondsLeft).toBeLessThanOrEqual(300);
    expect(res.redirectedTo).toBe("https://api.cloudinary.com/v1_1/demo-cloud/download?signed=1");
    expect(res.headers["Cache-Control"]).toBe("private, no-store");
  });

  test("a raw PDF is requested by its id alone: the extension is already in the id, so no format is sent", async () => {
    await driver.sendPrivate(response(), "cloudinary:raw:pdf:findit/proofs/abc.pdf");
    const [publicId, format, options] = cloudinary.utils.private_download_url.mock.calls[0];
    expect(publicId).toBe("findit/proofs/abc.pdf");
    expect(format).toBeUndefined();
    expect(options).toMatchObject({ resource_type: "raw", type: "authenticated" });
  });

  test("a key from another driver, or garbage, is a 404 and asks Cloudinary for nothing", async () => {
    for (const key of ["local:proofs/abc.png", "garbage", "cloudinary:image"]) {
      const res = response();
      await driver.sendPrivate(res, key);
      expect(res.statusCode).toBe(404);
    }
    expect(cloudinary.utils.private_download_url).not.toHaveBeenCalled();
  });
});

describe("deleting", () => {
  test("a private file is destroyed by the id, resource type and 'authenticated' type in its key", async () => {
    await driver.removePrivate("cloudinary:raw:pdf:findit/proofs/abc.pdf");
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("findit/proofs/abc.pdf", {
      resource_type: "raw",
      type: "authenticated",
    });
    await driver.removePrivate("cloudinary:image:png:findit/proofs/def");
    expect(cloudinary.uploader.destroy).toHaveBeenLastCalledWith("findit/proofs/def", {
      resource_type: "image",
      type: "authenticated",
    });
  });

  test("a public photo is destroyed by the id in its URL, with or without a version segment", async () => {
    await driver.removePublic("https://res.cloudinary.com/demo-cloud/image/upload/v1712345678/findit/items/abc.jpg");
    expect(cloudinary.uploader.destroy).toHaveBeenLastCalledWith("findit/items/abc", { resource_type: "image" });
    await driver.removePublic("https://res.cloudinary.com/demo-cloud/image/upload/findit/items/def.webp");
    expect(cloudinary.uploader.destroy).toHaveBeenLastCalledWith("findit/items/def", { resource_type: "image" });
  });

  test("it never deletes anything outside the findit folder, or things that aren't its own keys", async () => {
    await driver.removePublic("https://res.cloudinary.com/demo-cloud/image/upload/v1/other-project/abc.jpg");
    await driver.removePublic("/uploads/items/abc.png");
    await driver.removePrivate("local:proofs/abc.png");
    await driver.removePrivate("garbage");
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });

  test("a failed delete is logged, never thrown (it must not break the request that triggered it)", async () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    cloudinary.uploader.destroy.mockRejectedValue(new Error("network down"));
    await expect(driver.removePrivate("cloudinary:image:png:findit/proofs/abc")).resolves.toBeUndefined();
    log.mockRestore();
  });
});
