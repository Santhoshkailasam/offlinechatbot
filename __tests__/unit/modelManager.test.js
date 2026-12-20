import * as FileSystem from "expo-file-system/legacy";
import { initLlama, releaseAllLlama, __mockCompletion } from "llama.rn";
import * as modelManager from "../../src/utils/modelManager";

describe("Unit: modelManager.js", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await modelManager.unloadModel();
  });

  describe("getModelPath", () => {
    it("returns a path inside FileSystem.documentDirectory ending with .gguf", () => {
      const path = modelManager.getModelPath();
      expect(path).toBe("file:///mock/documents/Qwen3-0.6B-Q4_K_M.gguf");
    });
  });

  describe("checkModelExists", () => {
    it("returns true when file exists and meets minimum size", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({
        exists: true,
        size: 350 * 1024 * 1024,
      });
      await expect(modelManager.checkModelExists()).resolves.toBe(true);
    });

    it("returns false when file is partial/incomplete", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 100 });
      await expect(modelManager.checkModelExists()).resolves.toBe(false);
    });

    it("returns false when file does not exist", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: false });
      await expect(modelManager.checkModelExists()).resolves.toBe(false);
    });

    it("returns false on filesystem error", async () => {
      FileSystem.getInfoAsync.mockRejectedValueOnce(new Error("FS error"));
      await expect(modelManager.checkModelExists()).resolves.toBe(false);
    });
  });

  describe("downloadModel", () => {
    it("reports download progress and returns URI on success", async () => {
      const onProgress = jest.fn();
      const uri = await modelManager.downloadModel(onProgress);

      expect(uri).toBe(modelManager.getModelPath());
      expect(onProgress).toHaveBeenCalledWith(0.5);
      expect(onProgress).toHaveBeenCalledWith(1);
    });

    it("falls back to 0.5 progress when totalBytesExpectedToWrite <= 0", async () => {
      const onProgress = jest.fn();
      FileSystem.createDownloadResumable.mockImplementationOnce((url, uri, opts, cb) => ({
        downloadAsync: async () => {
          cb({ totalBytesWritten: 10, totalBytesExpectedToWrite: -1 });
          return { uri };
        },
      }));

      await modelManager.downloadModel(onProgress);
      expect(onProgress).toHaveBeenCalledWith(0.5);
    });

    it("returns null when download throws", async () => {
      FileSystem.createDownloadResumable.mockImplementationOnce(() => ({
        downloadAsync: async () => {
          throw new Error("Network failure");
        },
      }));

      await expect(modelManager.downloadModel(jest.fn())).resolves.toBeNull();
    });
  });

  describe("loadModel / isModelLoaded / unloadModel", () => {
    it("skips loading when model file does not exist", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: false });
      await modelManager.loadModel();
      expect(initLlama).not.toHaveBeenCalled();
      expect(modelManager.isModelLoaded()).toBe(false);
    });

    it("loads model when file exists and caches context", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      await modelManager.loadModel();
      expect(initLlama).toHaveBeenCalledTimes(1);
      expect(modelManager.isModelLoaded()).toBe(true);

      // Calling again should reuse cached context
      await modelManager.loadModel();
      expect(initLlama).toHaveBeenCalledTimes(1);
    });

    it("swallows initLlama error and resets loaded state", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      initLlama.mockRejectedValueOnce(new Error("OOM"));

      await expect(modelManager.loadModel()).resolves.toBeUndefined();
      expect(modelManager.isModelLoaded()).toBe(false);
    });

    it("unloads model via releaseAllLlama", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      await modelManager.loadModel();
      await modelManager.unloadModel();

      expect(releaseAllLlama).toHaveBeenCalled();
      expect(modelManager.isModelLoaded()).toBe(false);
    });
  });

  describe("generateResponse", () => {
    it("returns descriptive warning when model file is missing", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: false });
      const res = await modelManager.generateResponse("hi");
      expect(res).toContain("Model file not found");
    });

    it("lazily loads model and returns trimmed completion", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockResolvedValueOnce({ text: "  42  " });

      const res = await modelManager.generateResponse("What is the answer?", "teacher");
      expect(res).toBe("42");
      expect(__mockCompletion).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining("friendly teacher"),
        }),
        expect.any(Function)
      );
    });

    it("returns error string when completion throws", async () => {
      FileSystem.getInfoAsync.mockResolvedValueOnce({ exists: true, size: 350 * 1024 * 1024 });
      __mockCompletion.mockRejectedValueOnce(new Error("Context crashed"));

      const res = await modelManager.generateResponse("hello");
      expect(res).toContain("Context crashed");
    });
  });
});

