import { describe, expect, it } from "vitest";
import { HOME_MORE, pickHomeRequests } from "@/features/requests/home-requests";

const req = (id: string, urgency: "urgent" | "normal") => ({ id, urgency });

describe("pickHomeRequests", () => {
  it("features the newest urgent request and lists the rest newest first", () => {
    const items = [req("a", "normal"), req("b", "urgent"), req("c", "normal"), req("d", "urgent")];
    const { hero, more } = pickHomeRequests(items);
    expect(hero).toEqual(req("b", "urgent"));
    expect(more.map((r) => r.id)).toEqual(["a", "c", "d"]);
  });

  it("falls back to the newest request when none is urgent", () => {
    const { hero, more } = pickHomeRequests([req("a", "normal"), req("b", "normal")]);
    expect(hero).toEqual(req("a", "normal"));
    expect(more.map((r) => r.id)).toEqual(["b"]);
  });

  it("shows at most four more, and nothing at all for an empty list", () => {
    const many = Array.from({ length: 12 }, (_, i) => req(String(i), "normal"));
    expect(pickHomeRequests(many).more).toHaveLength(HOME_MORE);
    expect(pickHomeRequests([])).toEqual({ hero: null, more: [] });
  });

  it("works with a single request", () => {
    expect(pickHomeRequests([req("only", "urgent")])).toEqual({ hero: req("only", "urgent"), more: [] });
  });
});
