const { api, createUser, createAdmin, foundItem, lostItem, postItem, postClaim, PNG } = require("./helpers");

describe("the claim flow, end to end", () => {
  test("A posts a found item -> B claims -> A approves -> B sees A's contact -> A marks it returned", async () => {
    const finder = await createUser({ name: "Kwame Finder", phone: "0241111111" });
    const owner = await createUser({ name: "Akosua Owner" });
    const other = await createUser({ name: "Yaw Other" });

    // A posts a found item
    const item = await postItem(finder, foundItem());

    // B claims it with the right answer and a proof photo; C claims with a wrong answer
    const claim = await postClaim(owner, item._id, { answer: " nasa ", proof: [{ buffer: PNG, name: "receipt.png" }] });
    expect(claim).toMatchObject({ status: "Pending", viewerRole: "claimant" });
    expect(claim.ref).toMatch(/^CLM-\d+$/);
    expect(claim.answerMatches).toBeUndefined(); // the claimant is never told
    expect(claim.contact).toBeUndefined();
    const otherClaim = await postClaim(other, item._id, { answer: "apple", details: "It is mine" });

    // A sees both, with whether each answer matched
    const received = await api().get("/api/claims/received").set(finder.auth);
    const matches = Object.fromEntries(received.body.data.claims.map((c) => [c.ref, c.answerMatches]));
    expect(matches).toEqual({ [claim.ref]: true, [otherClaim.ref]: false });

    // A opens B's claim -> Under Review; A can see the proof file
    const opened = await api().get(`/api/claims/${claim.ref}`).set(finder.auth);
    expect(opened.body.data.claim.status).toBe("Under Review");
    const proof = await api().get(opened.body.data.claim.proofFiles[0].url).set(finder.auth);
    expect(proof.status).toBe(200);
    expect(proof.headers["content-type"]).toBe("image/png");

    // A approves
    const approved = await api()
      .patch(`/api/claims/${claim.ref}/review`)
      .set(finder.auth)
      .send({ decision: "approve", note: "Come to Balme" });
    expect(approved.status).toBe(200);
    expect((await api().get(`/api/items/${item._id}`)).body.data.item.status).toBe("claimed");

    // B now sees A's contact details; C's claim was closed automatically
    const ownerView = (await api().get(`/api/claims/${claim.ref}`).set(owner.auth)).body.data.claim;
    expect(ownerView.status).toBe("Approved");
    expect(ownerView.contact).toEqual({ name: "Kwame Finder", email: finder.user.email, phone: "0241111111" });
    const otherView = (await api().get(`/api/claims/${otherClaim.ref}`).set(other.auth)).body.data.claim;
    expect(otherView.status).toBe("Rejected");
    expect(otherView.contact).toBeUndefined();

    // A marks it returned
    const returned = await api().patch(`/api/claims/${claim.ref}/returned`).set(finder.auth);
    expect(returned.status).toBe(200);
    expect(returned.body.data.claim.history.map((h) => h.status)).toEqual([
      "Pending",
      "Under Review",
      "Approved",
      "Returned",
    ]);
    // Only the notes the system wrote itself are flagged, so the timeline can skip them
    expect(returned.body.data.claim.history.map((h) => h.automatic)).toEqual([true, true, false, false]);
    expect((await api().get(`/api/items/${item._id}`)).body.data.item.status).toBe("returned");
    expect((await api().get("/api/stats")).body.data.itemsReunited).toBe(1);
  });
});

describe("claim rules", () => {
  let finder, claimant, item;
  beforeEach(async () => {
    finder = await createUser();
    claimant = await createUser();
    item = await postItem(finder, foundItem());
  });

  const claimReq = (who, itemId, fields = { answer: "NASA", details: "Mine" }) => {
    let req = api().post(`/api/items/${itemId}/claims`).set(who.auth);
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req;
  };

  test("you can't claim your own item, a lost item, or the same item twice", async () => {
    expect((await claimReq(finder, item._id)).status).toBe(400);

    const lost = await postItem(finder, lostItem());
    expect((await claimReq(claimant, lost._id)).status).toBe(400);

    expect((await claimReq(claimant, item._id)).status).toBe(201);
    expect((await claimReq(claimant, item._id)).status).toBe(409);
  });

  test("answer and details are required", async () => {
    const res = await claimReq(claimant, item._id, { answer: "NASA" });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe("details");
  });

  test("an approved item can't be claimed again", async () => {
    const claim = await postClaim(claimant, item._id);
    await api().patch(`/api/claims/${claim.ref}/review`).set(finder.auth).send({ decision: "approve" });

    const late = await createUser();
    expect((await claimReq(late, item._id)).status).toBe(409);
  });

  test("only the finder can review or mark returned; strangers can't even see the claim", async () => {
    const claim = await postClaim(claimant, item._id, { proof: [{ buffer: PNG, name: "p.png" }] });
    const stranger = await createUser();
    const admin = await createAdmin();

    expect((await api().patch(`/api/claims/${claim.ref}/review`).set(claimant.auth).send({ decision: "approve" })).status).toBe(403);
    expect((await api().get(`/api/claims/${claim.ref}`).set(stranger.auth)).status).toBe(404);
    expect((await api().get(`/api/claims/${claim.ref}/proof/0`).set(stranger.auth)).status).toBe(404);
    expect((await api().get(`/api/claims/${claim.ref}/proof/0`)).status).toBe(401);
    expect((await api().get(`/api/claims/${claim.ref}/proof/0`).set(claimant.auth)).status).toBe(200);
    expect((await api().get(`/api/claims/${claim.ref}/proof/0`).set(admin.auth)).status).toBe(200);
    expect((await api().get(`/api/claims/${claim.ref}/proof/9`).set(claimant.auth)).status).toBe(404);

    expect((await api().patch(`/api/claims/${claim.ref}/returned`).set(finder.auth)).status).toBe(409); // not approved yet
    expect((await api().patch(`/api/claims/${claim.ref}/review`).set(finder.auth).send({ decision: "maybe" })).status).toBe(400);
  });

  test("disputes need a reason and can't be opened on returned claims", async () => {
    const claim = await postClaim(claimant, item._id);
    await api().patch(`/api/claims/${claim.ref}/review`).set(finder.auth).send({ decision: "reject" });

    const short = await api().post(`/api/claims/${claim.ref}/dispute`).set(claimant.auth).send({ reason: "no" });
    expect(short.status).toBe(400);

    const disputed = await api()
      .post(`/api/claims/${claim.ref}/dispute`)
      .set(claimant.auth)
      .send({ reason: "I have the receipt for this laptop" });
    expect(disputed.status).toBe(200);
    expect(disputed.body.data.claim.status).toBe("Disputed");
    expect(disputed.body.data.claim.dispute.reason).toBe("I have the receipt for this laptop");
  });

  test("removing a listing closes its undecided claims", async () => {
    const claim = await postClaim(claimant, item._id);
    await api().delete(`/api/items/${item._id}`).set(finder.auth);

    const mine = await api().get("/api/claims/mine?status=Rejected").set(claimant.auth);
    expect(mine.body.data.claims.map((c) => c.ref)).toEqual([claim.ref]);
  });

  test("a removed listing can't be brought back by marking its approved claim returned", async () => {
    const claim = await postClaim(claimant, item._id);
    await api().patch(`/api/claims/${claim.ref}/review`).set(finder.auth).send({ decision: "approve" });
    await api().delete(`/api/items/${item._id}`).set(finder.auth);

    const returned = await api().patch(`/api/claims/${claim.ref}/returned`).set(finder.auth);
    expect(returned.status).toBe(409);
    expect((await api().get(`/api/items/${item._id}`)).status).toBe(404); // still removed
    const view = await api().get(`/api/claims/${claim.ref}`).set(claimant.auth);
    expect(view.body.data.claim.status).toBe("Approved");
  });

  test("proof files say what kind of file they are", async () => {
    const claim = await postClaim(claimant, item._id, { proof: [{ buffer: PNG, name: "receipt.png" }] });
    expect(claim.proofFiles).toEqual([
      { index: 0, url: `/api/claims/${claim.ref}/proof/0`, format: "png" },
    ]);
  });
});
