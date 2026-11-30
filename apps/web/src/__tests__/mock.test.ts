import { describe, it, expect } from "vitest";
import { login } from "../lib/api/mock/api";

describe("mock api", () => {
  it("logs in demo user", async () => {
    const res = await login({ email: "sofia@flowstate.app", password: "123" });
    expect(res.user.email).toBe("sofia@flowstate.app");
  });
});