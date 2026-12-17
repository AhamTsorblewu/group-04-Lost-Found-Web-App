// Checks the Cloudinary storage driver against a REAL Cloudinary account, using the app's own
// storage code. Run it once with a DEVELOPMENT account before deploying with
// STORAGE_DRIVER=cloudinary:
//
//   cd Backend
//   npm run check-cloudinary -- --i-confirm-this-is-a-development-account
//
// What it does, in a throwaway folder (findit/smoketest) that it deletes again:
//   1. uploads a public photo and fetches it from its URL
//   2. uploads several photos in one call
//   3. uploads a private image and a private PDF (type "authenticated")
//   4. asks the driver for a signed download link for each and downloads the file
//   5. checks the private files can NOT be fetched without a signature, or with a tampered one
//   6. checks the signed link expires in about 5 minutes
//   7. deletes everything and asks Cloudinary whether the files are really gone
//
// Credentials are read from CLOUDINARY_URL in the environment or in Backend/.env (never commit
// that file). They are not printed: signed links are shown without their query string and any
// error text is scrubbed. Nothing here touches MongoDB.
require("dotenv").config({ quiet: true });

const flag = "--i-confirm-this-is-a-development-account";
const url = process.env.CLOUDINARY_URL;

if (!url) {
  console.error(`CLOUDINARY_URL is not set, so nothing was tested.

How to set it up, without putting a secret in the repository:
  1. In the Cloudinary console of a DEVELOPMENT account (not the production one) open
     Settings > API Keys and copy the "API environment variable". It looks like
       cloudinary://<api_key>:<api_secret>@<cloud_name>
  2. Put it in Backend/.env, which git ignores:
       CLOUDINARY_URL=cloudinary://...
     or set it for one run only:
       PowerShell:  $env:CLOUDINARY_URL = "cloudinary://..."; npm run check-cloudinary -- ${flag}
       bash:        CLOUDINARY_URL="cloudinary://..." npm run check-cloudinary -- ${flag}
     On a host, store it in the platform's secret manager / environment-variable settings
     (never in the repository, a Docker image layer or a build log).
  3. Run:  npm run check-cloudinary -- ${flag}`);
  process.exit(2);
}

const match = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
if (!match) {
  console.error("CLOUDINARY_URL is set but is not in the form cloudinary://<api_key>:<api_secret>@<cloud_name>.");
  process.exit(2);
}
const [, apiKey, apiSecret, cloudName] = match;

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run with NODE_ENV=production. Use a development account.");
  process.exit(2);
}
if (!process.argv.includes(flag)) {
  console.error(`This will upload and delete a few small files in the Cloudinary account "${cloudName}".
Re-run with ${flag} once you are sure that is a development account.`);
  process.exit(2);
}

process.env.STORAGE_DRIVER = "cloudinary";
const { v2: cloudinary } = require("cloudinary");
const storage = require("../services/storage");

// Remove the credentials from anything that might be printed
const scrub = (text) =>
  String(text)
    .split(apiSecret).join("***")
    .split(apiKey).join("***")
    .replace(/signature=[0-9a-f]+/gi, "signature=***");
const noQuery = (u) => {
  const parsed = new URL(u);
  return `${parsed.origin}${parsed.pathname}`;
};

// Minimal files with real magic bytes (the 1x1 PNG is a complete, valid image)
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R/Size 4>>\n%%EOF\n"
);
const asFile = (buffer, mime, ext) => ({ buffer, detected: { mime, ext } });

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `\n        ${scrub(detail)}` : ""}`);
  return ok;
};
const attempt = async (name, fn) => {
  try {
    const detail = await fn();
    // fn returns undefined/"" on success or a string describing the failure
    return record(name, !detail, detail || "");
  } catch (error) {
    return record(name, false, `${error.name || "Error"}: ${error.message || JSON.stringify(error)}`);
  }
};

const created = { public: [], private: [] };

// A response object that captures what the driver would send to a browser
const captureDownload = async (key) => {
  const sent = { headers: {} };
  const res = {
    set: (name, value) => (sent.headers[name.toLowerCase()] = value),
    redirect: (target) => (sent.redirect = target),
    status: (code) => ((sent.status = code), res),
    json: (body) => (sent.body = body),
  };
  await storage.sendPrivate(res, key);
  return sent;
};
const publicIdOf = (key) => key.split(":").slice(3).join(":");
const resourceTypeOf = (key) => key.split(":")[1];

const main = async () => {
  console.log(`Cloudinary account under test: ${cloudName} (credentials not shown)\n`);

  // 1. one public photo
  let photoUrl;
  await attempt("Public photo: upload, then fetch it from its URL", async () => {
    photoUrl = await storage.savePublic(asFile(PNG, "image/png", ".png"), "smoketest");
    created.public.push(photoUrl);
    if (!/^https:\/\/res\.cloudinary\.com\/.+\/image\/upload\/.*findit\/smoketest\//.test(photoUrl)) {
      return `unexpected URL shape: ${noQuery(photoUrl)}`;
    }
    const r = await fetch(photoUrl);
    if (r.status !== 200) return `GET ${noQuery(photoUrl)} -> ${r.status}`;
    if (!(r.headers.get("content-type") || "").includes("image/png")) return `content-type ${r.headers.get("content-type")}`;
  });

  // 2. several photos in one call
  await attempt("Several photos in one call (savePublicMany): all three load", async () => {
    const urls = await storage.savePublicMany(
      [asFile(PNG, "image/png", ".png"), asFile(PNG, "image/png", ".png"), asFile(PNG, "image/png", ".png")],
      "smoketest"
    );
    created.public.push(...urls);
    if (new Set(urls).size !== 3) return "the three uploads did not get three different URLs";
    for (const u of urls) {
      const r = await fetch(u);
      if (r.status !== 200) return `GET ${noQuery(u)} -> ${r.status}`;
    }
  });

  // 3. private image + private PDF
  const keys = {};
  await attempt("Private image: upload as type 'authenticated'", async () => {
    keys.image = await storage.savePrivate(asFile(PNG, "image/png", ".png"), "smoketest");
    created.private.push(keys.image);
    if (!/^cloudinary:image:png:findit\/smoketest\//.test(keys.image)) return `unexpected key: ${keys.image}`;
  });
  await attempt("Private PDF: upload as type 'authenticated' (raw file)", async () => {
    keys.pdf = await storage.savePrivate(asFile(PDF, "application/pdf", ".pdf"), "smoketest");
    created.private.push(keys.pdf);
    if (!/^cloudinary:raw:pdf:findit\/smoketest\//.test(keys.pdf)) return `unexpected key: ${keys.pdf}`;
    console.log(`        stored public id: ${publicIdOf(keys.pdf)}`);
  });

  // 4. signed download links
  for (const [label, key, signature, mime] of [
    ["image", keys.image, [0x89, 0x50, 0x4e, 0x47], /^image\/png/],
    ["PDF", keys.pdf, [0x25, 0x50, 0x44, 0x46], /^application\/(pdf|octet-stream)/],
  ]) {
    if (!key) {
      record(`Signed download of the private ${label}`, false, "skipped: the upload above failed");
      continue;
    }
    await attempt(`Signed download of the private ${label}: the driver's link returns the file`, async () => {
      const sent = await captureDownload(key);
      if (!sent.redirect) return `no redirect (status ${sent.status})`;
      if (!/private|no-store/.test(sent.headers["cache-control"] || "")) return "response is missing Cache-Control: private, no-store";
      const r = await fetch(sent.redirect);
      if (r.status !== 200) return `signed link ${noQuery(sent.redirect)} -> ${r.status} ${(await r.text()).slice(0, 160)}`;
      const body = Buffer.from(await r.arrayBuffer());
      if (!signature.every((byte, i) => body[i] === byte)) return `the downloaded bytes are not the ${label} that was uploaded`;
      const type = r.headers.get("content-type") || "";
      console.log(`        downloaded ${body.length} bytes, content-type ${type}`);
      if (!mime.test(type)) return `unexpected content-type ${type}`;
    });
  }

  // 5. no access without a valid signature
  if (keys.image) {
    await attempt("Private image is NOT reachable without a signature", async () => {
      const direct = `https://res.cloudinary.com/${cloudName}/image/authenticated/${publicIdOf(keys.image)}.png`;
      const r = await fetch(direct);
      if (r.status === 200) return `an unsigned authenticated URL returned the file (${noQuery(direct)})`;
      console.log(`        unsigned delivery URL -> ${r.status} (expected 401/403/404)`);
    });
    await attempt("A signed link cannot be re-pointed at a different file (tampered public_id is refused)", async () => {
      const sent = await captureDownload(keys.image);
      const tampered = new URL(sent.redirect);
      tampered.searchParams.set("public_id", `${publicIdOf(keys.image)}x`);
      const r = await fetch(tampered);
      if (r.status === 200) return "a link with an altered public_id was accepted";
      console.log(`        tampered link -> ${r.status} (expected 401/403/404)`);
    });
  }
  if (keys.pdf) {
    await attempt("Private PDF is NOT reachable without a signature", async () => {
      const direct = `https://res.cloudinary.com/${cloudName}/raw/authenticated/${publicIdOf(keys.pdf)}`;
      const r = await fetch(direct);
      if (r.status === 200) return `an unsigned authenticated URL returned the file (${noQuery(direct)})`;
      console.log(`        unsigned delivery URL -> ${r.status} (expected 401/403/404)`);
    });
  }

  // 6. expiry
  if (keys.image) {
    await attempt("Signed link expires in about 5 minutes and carries no API secret", async () => {
      const sent = await captureDownload(keys.image);
      const left = Number(new URL(sent.redirect).searchParams.get("expires_at")) - Math.floor(Date.now() / 1000);
      if (!(left > 240 && left <= 300)) return `expires in ${left}s, expected about 300s`;
      if (sent.redirect.includes(apiSecret)) return "the API secret appears in the link";
    });
  }

  // 7. cleanup, then ask Cloudinary whether the files are gone
  await attempt("Delete: removePublic and removePrivate leave nothing behind", async () => {
    if (!created.public.length && !created.private.length) return "skipped: nothing was uploaded, so nothing could be deleted";
    await storage.removePublicMany(created.public);
    await storage.removePrivateMany(created.private);
    const left = [];
    for (const u of created.public) {
      const id = u.match(/\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i)?.[1];
      await cloudinary.api.resource(id, { resource_type: "image", type: "upload" }).then(() => left.push(`public ${id}`), () => {});
    }
    for (const key of created.private) {
      await cloudinary.api
        .resource(publicIdOf(key), { resource_type: resourceTypeOf(key), type: "authenticated" })
        .then(() => left.push(`private ${publicIdOf(key)}`), () => {});
    }
    created.public = [];
    created.private = [];
    if (left.length) return `still present after delete: ${left.join(", ")}`;
  });
};

main()
  .catch((error) => record("Unexpected error", false, `${error.name || "Error"}: ${error.message || JSON.stringify(error)}`))
  .finally(async () => {
    // Whatever happens above, do not leave test files in the account
    await Promise.allSettled([storage.removePublicMany(created.public), storage.removePrivateMany(created.private)]);
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
    if (failed.length) {
      console.log("NOT VERIFIED. Fix the failures above before deploying with STORAGE_DRIVER=cloudinary.");
      process.exitCode = 1;
    } else {
      console.log("Cloudinary upload, signed download, access control and delete all behaved as the app expects.");
    }
  });
