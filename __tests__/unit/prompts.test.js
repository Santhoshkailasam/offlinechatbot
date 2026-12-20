import {
  SYSTEM_PROMPTS,
  getSystemPrompt,
  RESPONSE_TEMPLATES,
} from "../../src/utils/prompts";

describe("Unit: prompts.js", () => {
  describe("SYSTEM_PROMPTS", () => {
    it("defines assistant, teacher, coder, and default prompts", () => {
      expect(typeof SYSTEM_PROMPTS.assistant).toBe("string");
      expect(typeof SYSTEM_PROMPTS.teacher).toBe("string");
      expect(typeof SYSTEM_PROMPTS.coder).toBe("string");
      expect(typeof SYSTEM_PROMPTS.default).toBe("string");
    });

    it("has non-empty prompt content for all personalities", () => {
      Object.entries(SYSTEM_PROMPTS).forEach(([, value]) => {
        expect(value.trim().length).toBeGreaterThan(10);
      });
    });

    it("keeps default aligned with assistant prompt", () => {
      expect(SYSTEM_PROMPTS.default).toBe(SYSTEM_PROMPTS.assistant);
    });
  });

  describe("getSystemPrompt", () => {
    it("returns assistant prompt when called with no argument", () => {
      expect(getSystemPrompt()).toBe(SYSTEM_PROMPTS.assistant);
    });

    it("returns exact prompt for known personalities", () => {
      expect(getSystemPrompt("assistant")).toBe(SYSTEM_PROMPTS.assistant);
      expect(getSystemPrompt("teacher")).toBe(SYSTEM_PROMPTS.teacher);
      expect(getSystemPrompt("coder")).toBe(SYSTEM_PROMPTS.coder);
    });

    it("falls back to default prompt for unknown personalities", () => {
      expect(getSystemPrompt("pirate")).toBe(SYSTEM_PROMPTS.default);
      expect(getSystemPrompt("")).toBe(SYSTEM_PROMPTS.default);
      expect(getSystemPrompt(null)).toBe(SYSTEM_PROMPTS.default);
    });

    it("guards against prototype pollution keys like toString or __proto__", () => {
      const result = getSystemPrompt("toString");
      expect(typeof result).toBe("string");
      expect(result).toBe(SYSTEM_PROMPTS.default);
    });
  });

  describe("RESPONSE_TEMPLATES", () => {
    it("returns formatted error message", () => {
      expect(RESPONSE_TEMPLATES.error("Network down")).toContain("Network down");
    });

    it("handles missing or empty error message", () => {
      expect(RESPONSE_TEMPLATES.error()).toContain("Unknown error");
      expect(RESPONSE_TEMPLATES.error("")).toContain("Unknown error");
    });

    it("provides non-empty notLoaded and noResponse strings", () => {
      expect(RESPONSE_TEMPLATES.notLoaded.length).toBeGreaterThan(0);
      expect(RESPONSE_TEMPLATES.noResponse.length).toBeGreaterThan(0);
    });
  });
});

