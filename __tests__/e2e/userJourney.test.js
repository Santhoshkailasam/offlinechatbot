import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import App from "../../App";
import * as modelManager from "../../src/utils/modelManager";
import * as llamaService from "../../src/utils/llamaService";

jest.mock("../../src/utils/modelManager", () => ({
  checkModelExists: jest.fn(),
  downloadModel: jest.fn(),
}));

jest.mock("../../src/utils/llamaService", () => ({
  loadModel: jest.fn(async () => undefined),
  generateResponse: jest.fn(async (prompt) => `Local answer to: ${prompt}`),
  stopGeneration: jest.fn(async () => undefined),
}));

describe("E2E (Simulated): Full Offline Chatbot User Journey", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("completes onboarding -> chat -> theme switch -> new chat -> persistence check", async () => {
    // 1. Fresh install: model not downloaded yet
    modelManager.checkModelExists.mockResolvedValueOnce(false);
    modelManager.downloadModel.mockImplementationOnce(async (onProgress) => {
      onProgress(0.25);
      onProgress(0.75);
      onProgress(1);
      return "file:///mock/documents/tinyllama.gguf";
    });

    const { getByText, getByPlaceholderText, getByLabelText } = render(<App />);

    // 2. Onboarding DownloadScreen
    await waitFor(() => expect(getByText("Download")).toBeTruthy());
    fireEvent.press(getByText("Download"));

    await waitFor(() => expect(getByText("Next")).toBeTruthy());
    fireEvent.press(getByText("Next"));

    // 3. Arrived at ChatScreen
    await waitFor(() => {
      expect(getByText("Kintlo AI")).toBeTruthy();
      expect(getByText("How can I assist you?")).toBeTruthy();
    });
    expect(llamaService.loadModel).toHaveBeenCalledTimes(1);

    // 4. Send a message and verify streamed response
    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "What is edge AI?");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("What is edge AI?")).toBeTruthy();
      expect(getByText("Local answer to: What is edge AI?")).toBeTruthy();
    });

    // 5. Open sidebar and toggle theme
    fireEvent.press(getByLabelText("Open chat history"));
    await waitFor(() => expect(getByText("🌙")).toBeTruthy());
    fireEvent.press(getByText("🌙"));
    await waitFor(() => expect(getByText("☀️")).toBeTruthy());

    // 6. Create a new chat session
    fireEvent.press(getByLabelText("New chat"));
    await waitFor(() => expect(getByText("How can I assist you?")).toBeTruthy());

    // 7. Verify both sessions are persisted in AsyncStorage
    const saved = JSON.parse(await AsyncStorage.getItem("aria_sessions_v2"));
    expect(saved).toHaveLength(2);
    expect(saved[0].messages.some((m) => m.text === "What is edge AI?")).toBe(true);
    expect(saved[1].messages).toHaveLength(0);
  });
});

