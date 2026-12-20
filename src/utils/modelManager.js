// Unified model manager — re-exports the single llamaService implementation
// to prevent duplicate MODEL_URL / MODEL_PATH / initLlama configurations.
export {
  checkModelExists,
  downloadModel,
  loadModel,
  generateResponse,
  stopGeneration,
  unloadModel,
  getModelPath,
  isModelLoaded,
} from "./llamaService";
