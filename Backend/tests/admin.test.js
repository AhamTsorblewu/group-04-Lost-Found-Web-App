const { api, createUser, createAdmin, foundItem, lostItem, postItem, postClaim, PDF } = require("./helpers");

const review = (finder, ref, decision) =>
  api().patch(`/api/claims/${ref}/review`).set(finder.auth).send({ decision });
const dispute = (who, ref, reason = "This decision was wrong, I can prove it") =>
  api().post(`/api/claims/${ref}/dispute`).set(who.auth).send({ reason });
const resolve = (admin, ref, outcome, note = "Checked the evidence") =>
  api().patch(`/api/admin/claims/${ref}/resolve`).set(admin.auth).send({ outcome, note });
const statusOf = async (admin, ref) => (await api().get(`/api/claims/${ref}`).set(admin.auth)).body.data.claim.status;
const itemStatus = async (admin, ref) =>
  (await api().get(`/api/admin/items?q=${ref}`).set(admin.auth)).body.data.items[0].status;

describe("admin access", () => {
  test("every admin endpoint is closed to students and to anonymous users", async () => {
    const student = await createUser();
    const endpoints = [
      ["get", "/api/admin/stats"],
      ["get", "/api/admin/items"],
      ["get", "/api/admin/claims"],
      ["get", "/api/admin/users"],
      ["get", "/api/admin/verifications"],
      ["get", "/api/admin/audit"],
      ["patch", "/api/admin/claims/CLM-1/resolve"],
    ];
    for (const [method, url] of endpoints) {
      expect((await api()[method](url).set(student.auth)).status).toBe(403);
      expect((await api()[method](url)).status).toBe(401);
    }
  });

  test("dashboard stats", async () => {
    const admin = await createAdmin();
    const finder = await createUser();
    await postItem(finder, foundItem());
    await postItem(finder, lostItem());

    const res = await api().get("/api/admin/stats").set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      users: { total: 1, active: 1 },
      items: { byType: { lost: 1, found: 1 }, byStatus: { active: 2 } },
      claims: { openDisputes: 0 },
      last7Days: { newItems: 2 },
    });
  });

  test("daily activity covers the last 7 days, oldest first, with zeros filled in", async () => {
    const admin = await createAdmin();
    const finder = await createUser();
    const claimant = await createUser();
    const item = await postItem(finder, foundItem());
    await postItem(finder, lostItem());
    const claim = await postClaim(claimant, item._id);
    await review(finder, claim.ref, "approve");
    await api().patch(`/api/claims/${claim.ref}/returned`).set(finder.auth);

    const { daily } = (await api().get("/api/admin/stats").set(admin.auth)).body.data;
    expect(daily).toHaveLength(7);
    const dates = daily.map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
    expect(daily[6].date).toBe(new Date().toISOString().slice(0, 10));
    expect(daily[6]).toEqual({ date: daily[6].date, posted: 2, returned: 1 });
    expect(daily.slice(0, 6).every((d) => d.posted === 0 && d.returned === 0)).toBe(true);
  });
});

describe("resolving disputes", () => {
  let admin, finder, b, c, item;
  beforeEach(async () => {
    admin = await createAdmin();
    finder = await createUser();
    b = await createUser();
    c = await createUser();
    item = await postItem(finder, foundItem());
  });

  test("approve: the disputing claimant gets the item, the previous holder is rejected", async () => {
    const bClaim = await postClaim(b, item._id);
    const cClaim = await postClaim(c, item._id);
    await review(finder, bClaim.ref, "approve"); // C is auto-rejected
    await dispute(c, cClaim.ref);

    const queue = await api().get("/api/admin/claims?status=Disputed").set(admin.auth);
    expect(queue.body.data.claims.map((cl) => cl.ref)).toEqual([cClaim.ref]);
    expect(queue.body.data.claims[0].dispute.previousStatus).toBe("Rejected");

    const res = await resolve(admin, cClaim.ref, "approve");
    expect(res.status).toBe(200);
    expect(await statusOf(admin, cClaim.ref)).toBe("Approved");
    expect(await statusOf(admin, bClaim.ref)).toBe("Rejected");
    expect(await itemStatus(admin, item.ref)).toBe("claimed");
  });

  test("reject: a disputed approved claim is rejected and the item goes back on the list", async () => {
    const bClaim = await postClaim(b, item._id);
    await review(finder, bClaim.ref, "approve");
    await dispute(finder, bClaim.ref, "The claimant never came to collect it");

    await resolve(admin, bClaim.ref, "reject");
    expect(await statusOf(admin, bClaim.ref)).toBe("Rejected");
    expect(await itemStatus(admin, item.ref)).toBe("active");
  });

  test("dismiss: the claim goes back to its previous status", async () => {
    const bClaim = await postClaim(b, item._id);
    await review(finder, bClaim.ref, "reject");
    await dispute(b, bClaim.ref);

    const res = await resolve(admin, bClaim.ref, "dismiss");
    expect(res.body.data.claim.status).toBe("Rejected");
    expect(res.body.data.claim.dispute).toMatchObject({ outcome: "dismiss", resolvedBy: { name: admin.user.name } });

    expect((await resolve(admin, bClaim.ref, "dismiss")).status).toBe(409); // no longer disputed
  });

  test("approve is refused once the item was handed over, and a note is required", async () => {
    const bClaim = await postClaim(b, item._id);
    const cClaim = await postClaim(c, item._id);
    await review(finder, bClaim.ref, "approve");
    await api().patch(`/api/claims/${bClaim.ref}/returned`).set(finder.auth);
    await dispute(c, cClaim.ref);

    expect((await resolve(admin, cClaim.ref, "approve", "")).status).toBe(400);
    expect((await resolve(admin, cClaim.ref, "approve")).status).toBe(409);
  });
});

describe("notifications", () => {
  test("claim events notify the right people, and users only see their own", async () => {
    const finder = await createUser();
    const claimant = await createUser();
    const admin = await createAdmin();
    const item = await postItem(finder, foundItem());

    const claim = await postClaim(claimant, item._id);
    await api().get(`/api/claims/${claim.ref}`).set(finder.auth); // -> Under Review
    await review(finder, claim.ref, "approve");
    await dispute(claimant, claim.ref);

    const typesFor = async (who) =>
      (await api().get("/api/notifications").set(who.auth)).body.data.notifications.map((n) => n.type);
    expect(await typesFor(finder)).toEqual(["dispute_opened", "claim_received"]);
    expect(await typesFor(claimant)).toEqual(["claim_approved", "claim_under_review"]);
    expect(await typesFor(admin)).toEqual(["dispute_opened"]);

    const list = await api().get("/api/notifications").set(claimant.auth);
    expect(list.body.data.unreadCount).toBe(2);
    const first = list.body.data.notifications[0];
    expect(first.link).toBe(`/claims/${claim.ref}`);

    expect((await api().patch(`/api/notifications/${first._id}/read`).set(finder.auth)).status).toBe(404);
    expect((await api().patch(`/api/notifications/${first._id}/read`).set(claimant.auth)).body.data.notification.read).toBe(true);

    const readAll = await api().patch("/api/notifications/read-all").set(claimant.auth);
    expect(readAll.body.data.updated).toBe(1);
    expect((await api().get("/api/notifications?unread=true").set(claimant.auth)).body.data.total).toBe(0);
  });

  test("an admin removing a listing tells the owner", async () => {
    const owner = await createUser();
    const admin = await createAdmin();
    const item = await postItem(owner, lostItem());

    const res = await api().delete(`/api/admin/items/${item._id}`).set(admin.auth).send({ reason: "Duplicate listing" });
    expect(res.status).toBe(200);

    const n = (await api().get("/api/notifications").set(owner.auth)).body.data.notifications[0];
    expect(n.type).toBe("listing_removed");
    expect(n.message).toMatch(/Duplicate listing/);
  });
});

describe("student verification", () => {
  test("submit -> admin rejects with a note -> resubmit -> admin approves", async () => {
    const student = await createUser();
    const admin = await createAdmin();
    const id = student.user._id;
    const submit = () => api().post("/api/users/me/verification").set(student.auth).attach("document", PDF, "id.pdf");

    await submit();
    const queue = await api().get("/api/admin/verifications").set(admin.auth);
    expect(queue.body.data.users.map((u) => u.email)).toEqual([student.user.email]);

    const doc = await api().get(`/api/admin/verifications/${id}/document`).set(admin.auth);
    expect(doc.status).toBe(200);
    expect(doc.headers["content-type"]).toBe("application/pdf");

    const noNote = await api().patch(`/api/admin/verifications/${id}`).set(admin.auth).send({ decision: "reject" });
    expect(noNote.status).toBe(400);
    await api().patch(`/api/admin/verifications/${id}`).set(admin.auth).send({ decision: "reject", note: "Blurry photo" });

    await submit();
    const approved = await api().patch(`/api/admin/verifications/${id}`).set(admin.auth).send({ decision: "approve" });
    expect(approved.body.data.user).toMatchObject({ isVerified: true, verification: { status: "approved" } });

    const types = (await api().get("/api/notifications").set(student.auth)).body.data.notifications.map((n) => n.type);
    expect(types).toEqual(["verification_approved", "verification_rejected"]);
  });

  test("REQUIRE_VERIFICATION=true stops unverified students posting and claiming", async () => {
    const unverified = await createUser();
    const verified = await createUser({ isVerified: true });
    const item = await postItem(verified, foundItem());

    process.env.REQUIRE_VERIFICATION = "true";
    try {
      const post = await api().post("/api/items").set(unverified.auth).send(lostItem());
      expect(post.status).toBe(403);
      expect(post.body.code).toBe("VERIFICATION_REQUIRED");

      const claim = await api().post(`/api/items/${item._id}/claims`).set(unverified.auth).send({ answer: "x", details: "y" });
      expect(claim.status).toBe(403);

      expect((await api().post("/api/items").set(verified.auth).send(lostItem())).status).toBe(201);
    } finally {
      delete process.env.REQUIRE_VERIFICATION;
    }
  });
});

describe("audit log", () => {
  test("records claim decisions and admin actions, with filters", async () => {
    const admin = await createAdmin();
    const finder = await createUser();
    const claimant = await createUser();
    const item = await postItem(finder, foundItem());
    const claim = await postClaim(claimant, item._id);
    await review(finder, claim.ref, "approve");
    await api().patch(`/api/users/${claimant.user._id}/status`).set(admin.auth).send({ status: "suspended", note: "Test" });

    const all = await api().get("/api/admin/audit").set(admin.auth);
    expect(all.body.data.entries.map((e) => e.action)).toEqual(["user.suspended", "claim.approved", "claim.submitted"]);
    expect(all.body.data.entries[1]).toMatchObject({ targetRef: claim.ref, actor: { name: finder.user.name } });

    const claimsOnly = await api().get("/api/admin/audit?action=claim").set(admin.auth);
    expect(claimsOnly.body.data.total).toBe(2);
    const users = await api().get("/api/admin/audit?targetType=user").set(admin.auth);
    expect(users.body.data.entries.map((e) => e.action)).toEqual(["user.suspended"]);
    expect((await api().get("/api/admin/audit?actor=nope").set(admin.auth)).status).toBe(400);
  });
});
