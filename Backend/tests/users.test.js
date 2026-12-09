const AuditLog = require("../models/auditLog");
const { api, createUser, createAdmin, PDF, FAKE_PNG } = require("./helpers");

describe("PATCH /api/users/me", () => {
  test("updates name, phone and programme only", async () => {
    const { user, auth } = await createUser();
    const res = await api()
      .patch("/api/users/me")
      .set(auth)
      .send({ phone: "0559999999", role: "admin", email: "evil@x.com", isVerified: true });

    expect(res.status).toBe(200);
    const updated = res.body.data.user;
    expect(updated.phone).toBe("0559999999");
    expect(updated.role).toBe("user");
    expect(updated.email).toBe(user.email);
    expect(updated.isVerified).toBe(false);
  });

  test("400 when there is nothing to update", async () => {
    const { auth } = await createUser();
    const res = await api().patch("/api/users/me").set(auth).send({ role: "admin" });
    expect(res.status).toBe(400);
  });
});

describe("admin user management", () => {
  test("only admins can list users, and passwords are never included", async () => {
    const student = await createUser();
    const admin = await createAdmin();

    expect((await api().get("/api/users").set(student.auth)).status).toBe(403);

    const res = await api().get("/api/users").set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.users).toHaveLength(2);
    for (const u of res.body.data.users) expect(u.password).toBeUndefined();
  });

  test("suspend and reactivate are audited; admins can't suspend themselves", async () => {
    const student = await createUser();
    const admin = await createAdmin();

    const suspend = await api()
      .patch(`/api/users/${student.user._id}/status`)
      .set(admin.auth)
      .send({ status: "suspended", note: "Spam" });
    expect(suspend.status).toBe(200);
    expect((await api().get("/api/auth/me").set(student.auth)).status).toBe(403);

    const self = await api().patch(`/api/users/${admin.user._id}/status`).set(admin.auth).send({ status: "suspended" });
    expect(self.status).toBe(400);

    const badId = await api().patch("/api/users/123/status").set(admin.auth).send({ status: "active" });
    expect(badId.status).toBe(400);

    const entry = await AuditLog.findOne({ action: "user.suspended" });
    expect(entry).toMatchObject({ targetRef: student.user.email, note: "Spam" });
  });
});

describe("POST /api/users/me/verification", () => {
  test("stores the student ID privately and marks it pending", async () => {
    const { auth } = await createUser();
    const res = await api().post("/api/users/me/verification").set(auth).attach("document", PDF, "id.pdf");

    expect(res.status).toBe(200);
    expect(res.body.data.user.verification).toMatchObject({ status: "pending", hasDocument: true });
    expect(res.body.data.user.verification.document).toBeUndefined();

    const again = await api().post("/api/users/me/verification").set(auth).attach("document", PDF, "id.pdf");
    expect(again.status).toBe(409);
  });

  test("rejects a missing file and a file that isn't really an image or PDF", async () => {
    const { auth } = await createUser();
    expect((await api().post("/api/users/me/verification").set(auth)).status).toBe(400);

    const fake = await api()
      .post("/api/users/me/verification")
      .set(auth)
      .attach("document", FAKE_PNG, { filename: "id.png", contentType: "image/png" });
    expect(fake.status).toBe(400);
  });
});
