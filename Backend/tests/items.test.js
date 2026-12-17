const fs = require("fs");
const path = require("path");
const Item = require("../models/item");
const { api, createUser, createAdmin, daysAgo, foundItem, lostItem, postItem, pathOf, PNG, JPG, FAKE_PNG } =
  require("./helpers");

const uploadedFiles = () => {
  const dir = path.join(process.env.UPLOAD_DIR, "public", "items");
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};

describe("browsing items", () => {
  let finder;
  beforeEach(async () => {
    finder = await createUser({ isVerified: true });
    // Oldest first, so createdAt order matches the list order below
    await postItem(finder, lostItem({ title: "Silver wristwatch", category: "Accessories", location: "Sports Stadium", date: daysAgo(10) }));
    await postItem(finder, foundItem({ title: "Green hoodie", category: "Clothing", location: "Legon Hall Annex", date: daysAgo(7) }));
    await postItem(finder, foundItem({ title: "Bunch of keys with red tag", category: "Keys", location: "Commonwealth Hall", date: daysAgo(3) }));
    await postItem(finder, lostItem({ title: "White AirPods case", category: "Electronics", location: "Central Cafeteria", date: daysAgo(2) }));
    await postItem(finder, foundItem({ title: "Black HP laptop", category: "Electronics", location: "Balme Library", date: daysAgo(1) }));
  });

  const titles = (res) => res.body.data.items.map((i) => i.title);

  test("lists newest first with pagination info", async () => {
    const res = await api().get("/api/items?limit=2");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 5, page: 1, pages: 3 });
    expect(titles(res)).toEqual(["Black HP laptop", "White AirPods case"]);

    const oldest = await api().get("/api/items?sort=oldest&limit=2&page=2");
    expect(titles(oldest)).toEqual(["Bunch of keys with red tag", "White AirPods case"]);
  });

  test("filters by type, category, search text, location and date", async () => {
    expect(titles(await api().get("/api/items?type=found&category=Electronics"))).toEqual(["Black HP laptop"]);
    expect(titles(await api().get("/api/items?q=keys"))).toEqual(["Bunch of keys with red tag"]);
    expect(titles(await api().get("/api/items?location=hall")).sort()).toEqual(
      ["Bunch of keys with red tag", "Green hoodie"].sort()
    );
    expect(titles(await api().get(`/api/items?from=${daysAgo(4)}&to=${daysAgo(1.5)}`)).sort()).toEqual(
      ["Bunch of keys with red tag", "White AirPods case"].sort()
    );
  });

  test("search matches partial words, category and reference, and treats input literally", async () => {
    expect(titles(await api().get("/api/items?q=lapt"))).toEqual(["Black HP laptop"]);
    expect(titles(await api().get("/api/items?q=electronics"))).toContain("White AirPods case");

    const [laptop] = (await api().get("/api/items?q=laptop")).body.data.items;
    expect(titles(await api().get(`/api/items?q=${laptop.ref.toLowerCase()}`))).toEqual(["Black HP laptop"]);

    expect(titles(await api().get("/api/items?q=.*"))).toEqual([]);
  });

  test("rejects bad filter values", async () => {
    expect((await api().get("/api/items?category=Phones")).status).toBe(400);
    expect((await api().get("/api/items?limit=500")).status).toBe(400);
    expect((await api().get("/api/items?from=yesterday")).status).toBe(400);
    expect((await api().get("/api/items?status=removed")).status).toBe(400);
  });

  test("never exposes the secret answer or the poster's contact details", async () => {
    const list = await api().get("/api/items");
    const one = await api().get(`/api/items/${list.body.data.items[0]._id}`);

    for (const item of [...list.body.data.items, one.body.data.item]) {
      expect(item.verificationAnswer).toBeUndefined();
      expect(Object.keys(item.postedBy).sort()).toEqual(["_id", "isVerified", "name"]);
    }
    expect(one.body.data.item.verificationQuestion).toBe("What sticker is on the lid?");
  });

  test("related items prefer the same category", async () => {
    const laptop = (await api().get("/api/items?q=laptop")).body.data.items[0];
    const res = await api().get(`/api/items/${laptop._id}/related`);
    expect(res.status).toBe(200);
    expect(res.body.data.items[0].title).toBe("White AirPods case"); // also Electronics
    expect(res.body.data.items).toHaveLength(3);
  });

  test("public stats count items", async () => {
    const res = await api().get("/api/stats");
    expect(res.body.data).toMatchObject({ totalItems: 5, lostItems: 2, foundItems: 3, itemsReunited: 0 });
  });
});

describe("posting and editing items", () => {
  test("found items need a question and answer; the answer is stored hashed", async () => {
    const owner = await createUser();
    const missing = await api().post("/api/items").set(owner.auth).send(foundItem({ verificationAnswer: undefined }));
    expect(missing.status).toBe(400);
    expect(missing.body.errors[0].field).toBe("verificationAnswer");

    const item = await postItem(owner, foundItem());
    expect(item.ref).toMatch(/^FND-\d+$/);
    const stored = await Item.findById(item._id).select("+verificationAnswer");
    expect(stored.verificationAnswer).toMatch(/^\$2[aby]\$/);
    expect(await stored.checkVerificationAnswer("  nasa ")).toBe(true);
  });

  test("lost items drop any secret question", async () => {
    const owner = await createUser();
    const item = await postItem(owner, lostItem({ verificationQuestion: "Q?", verificationAnswer: "A" }));
    expect(item.ref).toMatch(/^LST-\d+$/);
    expect(item.verificationQuestion).toBeUndefined();
  });

  test("rejects future dates, unknown categories, image URLs and anonymous posts", async () => {
    const owner = await createUser();
    const post = (body) => api().post("/api/items").set(owner.auth).send(body);

    expect((await post(lostItem({ date: "2099-01-01" }))).status).toBe(400);
    expect((await post(lostItem({ category: "Phones" }))).status).toBe(400);
    expect((await post(lostItem({ images: ["http://evil.example/x.png"] }))).status).toBe(400);
    expect((await api().post("/api/items").send(lostItem())).status).toBe(401);
  });

  test("only the owner or an admin can edit or remove a listing", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const admin = await createAdmin();
    const item = await postItem(owner, foundItem());

    expect((await api().patch(`/api/items/${item._id}`).set(stranger.auth).send({ title: "x" })).status).toBe(403);
    expect((await api().delete(`/api/items/${item._id}`).set(stranger.auth)).status).toBe(403);

    const edit = await api().patch(`/api/items/${item._id}`).set(owner.auth).send({ title: "Black folding laptop" });
    expect(edit.status).toBe(200);
    expect(edit.body.data.item.title).toBe("Black folding laptop");

    const typeChange = await api().patch(`/api/items/${item._id}`).set(owner.auth).send({ type: "lost" });
    expect(typeChange.status).toBe(400);

    expect((await api().patch(`/api/items/${item._id}`).set(admin.auth).send({ location: "Main gate" })).status).toBe(200);
  });

  test("removing is a soft delete: gone from public view, still in My Posted Items", async () => {
    const owner = await createUser();
    const item = await postItem(owner, lostItem());

    expect((await api().delete(`/api/items/${item._id}`).set(owner.auth)).status).toBe(200);
    expect((await api().get(`/api/items/${item._id}`)).status).toBe(404);
    expect((await api().get("/api/items")).body.data.total).toBe(0);

    const mine = await api().get("/api/items/mine").set(owner.auth);
    expect(mine.body.data.items[0]).toMatchObject({ _id: item._id, status: "removed" });
  });
});

describe("item photos", () => {
  const multipartItem = (req, fields) => {
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req;
  };

  test("uploads photos and serves them back", async () => {
    const owner = await createUser();
    const res = await multipartItem(api().post("/api/items").set(owner.auth), foundItem())
      .attach("photos", PNG, "a.png")
      .attach("photos", JPG, "b.jpg");

    expect(res.status).toBe(201);
    const { images } = res.body.data.item;
    expect(images).toHaveLength(2);

    const photo = await api().get(pathOf(images[0]));
    expect(photo.status).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");
    expect(photo.headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  test("photo addresses carry no host or port, whatever address the request used", async () => {
    const owner = await createUser();
    const res = await multipartItem(api().post("/api/items").set(owner.auth).set("Host", "other-host.example:9999"), foundItem())
      .attach("photos", PNG, "a.png")
      .attach("photos", JPG, "b.jpg");

    expect(res.status).toBe(201);
    for (const url of res.body.data.item.images) {
      expect(url).toMatch(/^\/uploads\/items\/[a-f0-9]{32}\.(png|jpg)$/);
    }
    // the stored value is what the API returns again later, from any host
    const again = await api().get(`/api/items/${res.body.data.item._id}`).set("Host", "somewhere-else.test");
    expect(again.body.data.item.images).toEqual(res.body.data.item.images);
    expect((await api().get(res.body.data.item.images[1])).status).toBe(200);
  });

  test("rejects files that aren't really images, and leaves nothing behind on failure", async () => {
    const owner = await createUser();
    const before = uploadedFiles().length;

    const fake = await multipartItem(api().post("/api/items").set(owner.auth), foundItem()).attach("photos", FAKE_PNG, {
      filename: "x.png",
      contentType: "image/png",
    });
    expect(fake.status).toBe(400);

    const invalid = await multipartItem(api().post("/api/items").set(owner.auth), foundItem({ date: "2099-01-01" })).attach(
      "photos",
      PNG,
      "a.png"
    );
    expect(invalid.status).toBe(400);
    expect(uploadedFiles().length).toBe(before);
  });

  test("editing can keep some photos, drop others and add new ones", async () => {
    const owner = await createUser();
    const created = await multipartItem(api().post("/api/items").set(owner.auth), foundItem())
      .attach("photos", PNG, "a.png")
      .attach("photos", JPG, "b.jpg");
    const [first, second] = created.body.data.item.images;

    const res = await api()
      .patch(`/api/items/${created.body.data.item._id}`)
      .set(owner.auth)
      .field("images", JSON.stringify([second]))
      .attach("photos", PNG, "c.png");

    expect(res.status).toBe(200);
    expect(res.body.data.item.images).toHaveLength(2);
    expect(res.body.data.item.images[0]).toBe(second);
    expect((await api().get(pathOf(first))).status).toBe(404); // dropped photo deleted

    const foreign = await api()
      .patch(`/api/items/${created.body.data.item._id}`)
      .set(owner.auth)
      .send({ images: ["http://evil.example/x.png"] });
    expect(foreign.status).toBe(400);
  });
});
