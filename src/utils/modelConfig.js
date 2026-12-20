import * as FileSystem from "expo-file-system/legacy";

export const MODEL_NAME = "Qwen3 0.6B · Q4_K_M";
export const MODEL_META = "~397 MB · Ultra-Fast · On-device";
export const MODEL_FILENAME = "Qwen3-0.6B-Q4_K_M.gguf";
export const MODEL_URL =
  "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf?download=true";
export const MODEL_PATH = FileSystem.documentDirectory + MODEL_FILENAME;

// Sanity check to catch interrupted/partial downloads (minimum ~300 MB)
export const MIN_MODEL_BYTES = 300 * 1024 * 1024;

export const LLAMA_CONFIG = {
  model: MODEL_PATH,
  use_mlock: false,
  n_ctx: 1024,
  n_threads: 4,
};

