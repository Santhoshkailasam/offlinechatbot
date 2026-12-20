import * as FileSystem from "expo-file-system/legacy";
import { initLlama, releaseAllLlama } from "llama.rn";
import {
  MODEL_NAME,
  MODEL_URL,
  MODEL_PATH,
  MIN_MODEL_BYTES,
  LLAMA_CONFIG,
} from "./modelConfig";
import {
  getSystemPrompt,
  sanitizePrompt,
  RESPONSE_TEMPLATES,
} from "./prompts";

let llamaContext = null;
let lastLoadError = null;

export const checkModelExists = async () => {
  try {
    const fileInfo = await FileSystem.getInfoAsync(MODEL_PATH);
    return Boolean(
      fileInfo.exists && (fileInfo.size ?? 0) >= MIN_MODEL_BYTES,
    );
  } catch (err) {
    console.log("❌ Check error:", err);
    return false;
  }
};

export const downloadModel = async (onProgress) => {
  try {
    console.log(`📥 Downloading ${MODEL_NAME} model...`);

    const downloadResumable = FileSystem.createDownloadResumable(
      MODEL_URL,
      MODEL_PATH,
      {},
      (progress) => {
        if (progress.totalBytesExpectedToWrite > 0) {
          const percent =
            progress.totalBytesWritten / progress.totalBytesExpectedToWrite;
          onProgress?.(percent);
        } else {
          onProgress?.(0.5);
        }
      },
    );

    const result = await downloadResumable.downloadAsync();
    console.log("✅ Download complete:", result.uri);
    return result.uri;
  } catch (err) {
    console.log("❌ Download error:", err);
    return null;
  }
};

export const loadModel = async () => {
  if (llamaContext) {
    console.log("✅ Model already loaded");
    return;
  }

  lastLoadError = null;
  const fileInfo = await FileSystem.getInfoAsync(MODEL_PATH);
  if (!fileInfo.exists) {
    lastLoadError = "Model file not found. Please download the model first.";
    console.log("⚠️ Model file not found, skipping load");
    return;
  }

  if ((fileInfo.size ?? 0) < MIN_MODEL_BYTES) {
    lastLoadError =
      "Model file is incomplete or corrupted. Please delete and re-download the model.";
    console.log("⚠️ Model file too small, skipping load:", fileInfo.size);
    return;
  }

  try {
    console.log(`🧠 Loading ${MODEL_NAME} into memory...`);
    console.log("📂 File size:", fileInfo.size, "bytes");

    llamaContext = await initLlama(LLAMA_CONFIG);

    if (!llamaContext) {
      lastLoadError =
        "Native AI engine (llama.rn) returned null. Use a development build or APK, not Expo Go.";
      console.log(
        "⚠️ initLlama returned null, model may not be initialized properly",
      );
      return;
    }

    console.log("✅ initLlama returned:", typeof llamaContext);
    console.log("✅ Model loaded and cached in memory!");
  } catch (err) {
    const rawMsg = err?.message || String(err);
    lastLoadError =
      /null|RNLlama|native module|not linked/i.test(rawMsg)
        ? `Native AI engine (llama.rn) is unavailable (${rawMsg}). Please run a development build or APK instead of Expo Go.`
        : rawMsg;
    console.log("❌ Load error:", rawMsg);
    llamaContext = null;
  }
};

export const generateResponse = async (
  prompt,
  personality = "assistant",
  onToken,
) => {
  try {
    console.log("🤖 generateResponse called with:", prompt.substring(0, 50));

    if (!llamaContext) {
      console.log("⚠️ Model not loaded, attempting to load...");
      await loadModel();
    }

    if (!llamaContext) {
      console.log("❌ Model failed to load");
      return lastLoadError
        ? `⚠️ Model not loaded: ${lastLoadError}`
        : RESPONSE_TEMPLATES.notLoaded;
    }

    const safePrompt = sanitizePrompt(prompt);
    const fullPrompt = `<|im_start|>system
${getSystemPrompt(personality)} /no_think<|im_end|>
<|im_start|>user
${safePrompt}<|im_end|>
<|im_start|>assistant
`;

    console.log("⏳ Starting completion request...");
    let streamed = "";
    const result = await llamaContext.completion(
      {
        prompt: fullPrompt,
        n_predict: 256,
        temperature: 0.3,
        top_p: 0.9,
        stop: ["<|im_end|>", "<|im_start|>"],
      },
      (data) => {
        if (!onToken || !data?.token) return;
        streamed += data.token;
        const clean = streamed.replace(/<think>[\s\S]*?<\/think>/gi, "").trimStart();
        if (clean) onToken(clean);
      },
    );

    console.log("✅ Response received, processing...");

    // Strip any Qwen3 <think>...</think> reasoning tags from visible output
    let text = (result.text || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .trim();

    if (!text) {
      return RESPONSE_TEMPLATES.noResponse;
    }

    // Remove common preambles
    text = text
      .replace(
        /^(Sure[,.]?\s*|Happy to help[,.]?\s*|Here['']?s\s*|Let me\s*|Of course[,.]?\s*)/gi,
        "",
      )
      .trim();

    // Ensure list items (1., 2., 3., A., B., C.) start on new lines
    text = text.replace(/([^\n])(\d+\.|[A-Z]\.)\s+/g, "$1\n$2 ").trim();

    // Add better spacing for comparison responses
    text = text.replace(
      /\n(React|React Native|VS\.|Difference|Similarity|Key Point|Pros|Cons|Advantages|Disadvantages):/gi,
      "\n\n$1:",
    );

    console.log("✅ Response generated successfully");
    return text;
  } catch (err) {
    console.log("❌ Generate error:", err.message || err);
    return RESPONSE_TEMPLATES.error(err.message);
  }
};

export const stopGeneration = async () => {
  try {
    if (llamaContext?.stopCompletion) {
      await llamaContext.stopCompletion();
    }
  } catch (err) {
    console.log("❌ Stop error:", err);
  }
};

export const unloadModel = async () => {
  try {
    await releaseAllLlama();
    llamaContext = null;
    lastLoadError = null;
    console.log("🧹 Model unloaded");
  } catch (err) {
    console.log("❌ Unload error:", err);
  }
};

export const getModelPath = () => MODEL_PATH;
export const isModelLoaded = () => llamaContext !== null;
export const getLastLoadError = () => lastLoadError;
