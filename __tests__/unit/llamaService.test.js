import * as FileSystem from "expo-file-system/legacy";
import { initLlama, releaseAllLlama, __mockCompletion } from "llama.rn";
import * as llamaService from "../../src/utils/llamaService";
import { RESPONSE_TEMPLATES } from "../../src/utils/prompts";

describe("Unit: llamaService.js", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await llamaService.unloadModel();
  });

  describe("checkModelExists", () => {
    it("returns true when model file exists and meets minimum size", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({
        exists: true,
        size: 350 * 1024 * 1024,
      });
      await expect(llamaService.checkModelExists()).resolves.toBe(true);
    });

    it("returns false when filesystem throws", async () => {
      FileSystem.getInfoAsync.mockRejectedValueOnce(new Error("IO error"));
      await expect(llamaService.checkModelExists()).resolves.toBe(false);
    });
  });

  describe("loadModel", () => {
    it("loads model with Android-friendly Qwen3 config (use_mlock: false, n_ctx: 1024, n_threads: 4)", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      await llamaService.loadModel();

      expect(initLlama).toHaveBeenCalledWith({
        model: llamaService.getModelPath(),
        use_mlock: false,
        n_ctx: 1024,
        n_threads: 4,
      });
      expect(llamaService.isModelLoaded()).toBe(true);
    });

    it("handles initLlama returning null gracefully", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      initLlama.mockResolvedValueOnce(null);

      await llamaService.loadModel();
      expect(llamaService.isModelLoaded()).toBe(false);
    });

    it("swallows initLlama errors and keeps isModelLoaded false", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      initLlama.mockRejectedValueOnce(new Error("Native load failed"));

      await expect(llamaService.loadModel()).resolves.toBeUndefined();
      expect(llamaService.isModelLoaded()).toBe(false);
    });
  });

  describe("generateResponse", () => {
    it("returns descriptive error if model file is missing", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: false });
      const result = await llamaService.generateResponse("Hello");
      expect(result).toContain("Model file not found");
    });

    it("strips Qwen3 <think> blocks from output", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({
        text: "<think>internal reasoning</think>React is a UI library.",
      });

      const result = await llamaService.generateResponse("What is React?");
      expect(result).toBe("React is a UI library.");
    });

    it("strips common preambles from model output", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({ text: "Sure, React is a UI library." });

      const result = await llamaService.generateResponse("What is React?");
      expect(result).toBe("React is a UI library.");
    });

    it("formats numbered lists onto new lines", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({ text: "Points: 1. Fast 2. Offline" });

      const result = await llamaService.generateResponse("List benefits");
      expect(result).toContain("\n1. Fast");
      expect(result).toContain("\n2. Offline");
    });

    it("adds extra spacing before comparison keywords", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({
        text: "Overview\nPros: Fast\nCons: Large file",
      });

      const result = await llamaService.generateResponse("Compare");
      expect(result).toContain("\n\nPros:");
      expect(result).toContain("\n\nCons:");
    });

    it("returns noResponse template when model returns empty text", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({ text: "   " });

      const result = await llamaService.generateResponse("Empty test");
      expect(result).toBe(RESPONSE_TEMPLATES.noResponse);
    });

    it("falls back to assistant prompt for unknown personality", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({ text: "Hi!" });

      await llamaService.generateResponse("Hi", "unknown_mode");
      expect(__mockCompletion).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining("Kintlo AI"),
        }),
        expect.any(Function)
      );
    });

    it("returns error template when completion throws", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockRejectedValueOnce(new Error("Boom"));

      const result = await llamaService.generateResponse("Trigger error");
      expect(result).toBe(RESPONSE_TEMPLATES.error("Boom"));
    });

    it("unloads properly", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      await llamaService.loadModel();
      await llamaService.unloadModel();
      expect(releaseAllLlama).toHaveBeenCalled();
      expect(llamaService.isModelLoaded()).toBe(false);
    });
  });
});

