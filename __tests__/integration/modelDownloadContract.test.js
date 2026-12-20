import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");
const modelConfigSrc = fs.readFileSync(
  path.join(ROOT, "src/utils/modelConfig.js"),
  "utf8"
);
const modelManagerSrc = fs.readFileSync(
  path.join(ROOT, "src/utils/modelManager.js"),
  "utf8"
);
const llamaServiceSrc = fs.readFileSync(
  path.join(ROOT, "src/utils/llamaService.js"),
  "utf8"
);
const downloadScreenSrc = fs.readFileSync(
  path.join(ROOT, "src/screen/DownloadScreen.js"),
  "utf8"
);
const readmeSrc = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");

describe("Integration: Model & Configuration Contracts", () => {
  it("uses a single modelConfig.js for MODEL_URL and MODEL_FILENAME", () => {
    expect(modelConfigSrc).toContain("Qwen3-0.6B-Q4_K_M.gguf");
    expect(modelConfigSrc).toContain("unsloth/Qwen3-0.6B-GGUF");
    expect(llamaServiceSrc).toContain('from "./modelConfig"');
    expect(modelManagerSrc).toContain('from "./llamaService"');
  });

  it("documents the same model filename in README.md as in modelConfig.js", () => {
    const codeFilename = modelConfigSrc.match(/MODEL_FILENAME\s*=\s*"([^"]+)"/)?.[1];
    const readmeFilename = readmeSrc.match(/documentDirectory\s*\+\s*"([^"]+)"/)?.[1];
    expect(codeFilename).toBeTruthy();
    expect(readmeFilename).toBe(codeFilename);
  });

  it("avoids duplicate initLlama/download logic between modelManager and llamaService", () => {
    const mmHasInit = modelManagerSrc.includes("initLlama(");
    const lsHasInit = llamaServiceSrc.includes("initLlama(");
    expect(mmHasInit && lsHasInit).toBe(false);
  });

  it("reads model display metadata from modelConfig.js in DownloadScreen", () => {
    expect(downloadScreenSrc).toContain('from "../utils/modelConfig"');
    expect(downloadScreenSrc).toContain("{MODEL_NAME}");
    expect(downloadScreenSrc).toContain("{MODEL_META}");
  });
});
