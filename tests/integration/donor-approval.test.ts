import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { collections } from "@/lib/db/collections";
import { saveDonorProfileAction } from "@/features/donors/actions";
import { reviewDonorAction } from "@/features/moderation/actions";
import { listInbox } from "@/features/notifications/inbox.repository";
import { revealContactPhone } from "@/features/requests/request.service";
import { countDonors, findMatchingDonors } from "@/features/users/user.repository";
import { createDonor, createUser, insertRequest, viewerFor } from "./support/fixtures";
import { signInAs } from "./support/session";

const sent = vi.fn(async () => new Response(JSON.stringify({ messageId: "test" }), { status: 201 }));
beforeEach(() => {
  sent.mockClear();
  vi.stubGlobal("fetch", sent);
});

const profile = {
  fullName: "Rahim Uddin",
  bloodGroup: "B+",
  district: "Dhaka",
  area: "",
  phone: "01912345678",
  available: true,
  emailNotifications: true,
};

const matching = () =>
  findMatchingDonors({
    bloodGroup: "B+",
    district: "Dhaka",
    division: "Dhaka",
    excludeUserId: new ObjectId(),
    limit: 10,
  });

describe("donor approval", () => {
  it("gives donor rights only after an admin approves", async () => {
    const request = await insertRequest(await createUser(), { status: "published", allowPhoneReveal: true });
    const donor = await createUser();
    signInAs(donor);
    await saveDonorProfileAction(profile);

    await expect(revealContactPhone(await viewerFor(donor), request._id.toHexString())).rejects.toThrow();
    expect(await matching()).toHaveLength(0);
    expect(await countDonors()).toBe(0);
    await expect(reviewDonorAction(donor._id.toHexString(), "approved")).resolves.toMatchObject({
      ok: false,
    });

    signInAs(await createUser({ role: "admin" }));
    await expect(reviewDonorAction(donor._id.toHexString(), "approved")).resolves.toMatchObject({ ok: true });

    await expect(revealContactPhone(await viewerFor(donor), request._id.toHexString())).resolves.toBeTruthy();
    expect(await matching()).toHaveLength(1);
  });

  it("keeps earlier donors approved until their blood group or number changes", async () => {
    const donor = await createDonor();
    expect((await viewerFor(donor)).donor!.approval).toBe("approved");
    signInAs(donor);
    await saveDonorProfileAction({ ...profile, phone: "" });
    expect((await viewerFor(donor)).donor!.approval).toBe("approved");
    await saveDonorProfileAction({ ...profile, phone: "", bloodGroup: "O-" });
    expect((await viewerFor(donor)).donor!.approval).toBe("pending");
  });

  it("shows a rejected donor the reason and lets them ask again", async () => {
    const donor = await createUser();
    signInAs(donor);
    await saveDonorProfileAction(profile);
    signInAs(await createUser({ role: "admin" }));
    await reviewDonorAction(donor._id.toHexString(), "rejected", "Number unreachable");
    expect((await viewerFor(donor)).donor).toMatchObject({
      approval: "rejected",
      rejectionNote: "Number unreachable",
    });
    signInAs(donor);
    await saveDonorProfileAction(profile);
    const stored = await (await collections()).users.findOne({ _id: donor._id });
    expect(stored!.donorProfile!.approval).toEqual({ status: "pending" });
  });

  it("tells admins about a waiting donor once, and the donor about the decision", async () => {
    const admin = await createUser({ role: "admin" });
    const donor = await createUser();
    signInAs(donor);
    await saveDonorProfileAction(profile);
    await saveDonorProfileAction(profile);
    expect((await listInbox(admin._id)).map((n) => n.type)).toEqual(["donor_submitted"]);

    signInAs(admin);
    await reviewDonorAction(donor._id.toHexString(), "rejected", "Number unreachable");
    expect(await listInbox(donor._id)).toMatchObject([
      { type: "donor_rejected", excerpt: "Number unreachable" },
    ]);
    expect(sent).toHaveBeenCalledTimes(1);
  });
});
