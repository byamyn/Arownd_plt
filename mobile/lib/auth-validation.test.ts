import { describe, expect, it } from "vitest";

import { loginSchema, signupSchema, recoverySchema, resetPasswordSchema, usernameSchema } from "./auth-validation";

const credentials = { email: "user@example.com", password: "password123", confirmPassword: "password123" };

describe("auth validation", () => {
  it("rejects an invalid login email", () => {
    expect(loginSchema.safeParse({ email: "bad", password: "password123" }).success).toBe(false);
  });
  it("accepts a lowercase Latin username", () => {
    expect(signupSchema.safeParse({ ...credentials, username: "arownd.user" }).success).toBe(true);
  });
  it("normalizes username casing", () => {
    expect(signupSchema.parse({ ...credentials, username: "Arownd.User" }).username).toBe("arownd.user");
  });
  it("rejects reserved usernames", () => {
    expect(usernameSchema.safeParse("admin").success).toBe(false);
    expect(usernameSchema.safeParse("console").success).toBe(false);
  });
  it("rejects Arabic characters and spaces in usernames", () => {
    for (const username of ["أمين", "arownd user", "ab", "a..b", ".arownd"]) {
      expect(signupSchema.safeParse({ ...credentials, username }).success).toBe(false);
    }
  });
  it("rejects mismatched passwords", () => {
    expect(signupSchema.safeParse({ ...credentials, username: "arownd.user", confirmPassword: "different123" }).success).toBe(false);
  });
  it("does not require a business account type or business name at signup", () => {
    expect(signupSchema.safeParse({ ...credentials, username: "arownd.user" }).success).toBe(true);
  });
  it("validates password recovery email", () => {
    expect(recoverySchema.safeParse({ email: "person@example.com" }).success).toBe(true);
  });
  it("validates a password reset confirmation", () => {
    expect(resetPasswordSchema.safeParse({ password: "newpassword123", confirmPassword: "newpassword123" }).success).toBe(true);
  });
});
