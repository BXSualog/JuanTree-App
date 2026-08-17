import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app";

const app = createApp();

describe("AquillarAi API", () => {
  it("returns health status", async () => {
    const response = await request(app).get("/health");
    expect([200, 503]).toContain(response.status);
    expect(response.body.service).toBe("aquillarai-api");
  });

  it("rejects unauthenticated admin access", async () => {
    const response = await request(app).get("/admin/stats");
    expect(response.status).toBe(401);
  });

  it("rejects unauthenticated steward access", async () => {
    const response = await request(app).get("/steward/assignments/me");
    expect(response.status).toBe(401);
  });

  it("validates registration payload", async () => {
    const response = await request(app).post("/auth/register").send({
      fullName: "A",
      email: "not-an-email",
      password: "short",
    });
    expect(response.status).toBe(400);
  });

  it("rejects invalid bearer token on admin steward review", async () => {
    const response = await request(app)
      .patch("/admin/steward-applications/test-id")
      .set("Authorization", "Bearer invalid")
      .send({ status: "REJECTED", rejectReason: "Insufficient field experience provided." });
    expect(response.status).toBe(401);
  });
});
