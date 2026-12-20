import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Static Quality, Security & Hygiene Checks", () => {
  const appJs = read("App.js");
  const chatSrc = read("src/screen/chatbotscreen.jsx");
  const downloadSrc = read("src/screen/DownloadScreen.js");
  const llamaSrc = read("src/utils/llamaService.js");
  const modelSrc = read("src/utils/modelManager.js");
  const pkg = JSON.parse(read("package.json"));

  it("contains no hardcoded API keys or bearer tokens", () => {
    const combined = appJs + chatSrc + downloadSrc + llamaSrc + modelSrc;
    expect(combined).not.toMatch(/sk-[a-zA-Z0-9]{20,}/);
    expect(combined).not.toMatch(/AIza[0-9A-Za-z\-_]{35}/);
    expect(combined).not.toMatch(/hf_[a-zA-Z0-9]{20,}/);
  });

  it("does not use deprecated Clipboard import from react-native", () => {
    expect(chatSrc).not.toMatch(/import\s*\{[^}]*\bClipboard\b[^}]*\}\s*from\s*["']react-native["']/);
  });

  it("does not use web-only global alert() in React Native screens", () => {
    expect(downloadSrc).not.toMatch(/(?<!\.)\balert\s*\(/);
  });

  it("uses HTTPS for all external URLs", () => {
    const combined = appJs + chatSrc + downloadSrc + llamaSrc + modelSrc;
    const httpUrls = combined.match(/http:\/\/(?!localhost|127\.0\.0\.1)[^\s"']+/g) || [];
    expect(httpUrls).toEqual([]);
  });

  it("does not leave unused heavy dependencies in package.json", () => {
    const allSrc = appJs + chatSrc + downloadSrc + llamaSrc + modelSrc;
    const suspectDeps = ["axios", "expo-av", "expo-sqlite", "react-native-gifted-chat", "expo-linear-gradient"];
    const unused = suspectDeps.filter(
      (dep) => pkg.dependencies?.[dep] && !allSrc.includes(dep)
    );
    expect(unused).toEqual([]);
  });

  it("defines a test script in package.json", () => {
    expect(pkg.scripts?.test).toBeTruthy();
  });

  it("avoids unsafe prompt template delimiter injection in llamaService", () => {
    expect(llamaSrc).not.toMatch(/<\|user\|>\$\{prompt\}/);
  });
});

