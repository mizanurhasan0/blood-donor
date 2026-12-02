import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import { collections } from "@/lib/db/collections";
import { saveDonorProfileAction } from "@/features/donors/actions";
import { reviewDonorAction } from "@/features/moderation/actions";
import { revealContactPhone } from "@/features/requests/request.service";
import { countDonors, findMatchingDonors } from "@/features/users/user.repository";
import { createDonor, createUser, insertRequest, viewerFor } from "./support/fixtures";
import { signInAs } from "./support/session";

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
});
