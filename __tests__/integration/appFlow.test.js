import React from "react";
import { render, waitFor, fireEvent } from "@testing-library/react-native";
import App from "../../App";
import * as modelManager from "../../src/utils/modelManager";

jest.mock("../../src/utils/modelManager", () => ({
  checkModelExists: jest.fn(),
  downloadModel: jest.fn(),
}));

describe("Integration: App Boot & Screen Navigation Flow", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("navigates to DownloadScreen when model is missing, then transitions to ChatScreen on Next", async () => {
    modelManager.checkModelExists.mockResolvedValueOnce(false);
    modelManager.downloadModel.mockImplementationOnce(async (onProgress) => {
      onProgress(1);
      return "file:///mock/documents/tinyllama.gguf";
    });

    const { getByText } = render(<App />);

    await waitFor(() => {
      expect(getByText("Download")).toBeTruthy();
    });

    fireEvent.press(getByText("Download"));

    await waitFor(() => {
      expect(getByText("Next")).toBeTruthy();
    });

    fireEvent.press(getByText("Next"));

    await waitFor(() => {
      expect(getByText("Kintlo AI")).toBeTruthy();
      expect(getByText("How can I assist you?")).toBeTruthy();
    });
  });

  it("goes straight to ChatScreen when model already exists", async () => {
    modelManager.checkModelExists.mockResolvedValueOnce(true);

    const { getByText } = render(<App />);

    await waitFor(() => {
      expect(getByText("Kintlo AI")).toBeTruthy();
    });
  });

  it("recovers safely to DownloadScreen if checkModelExists rejects", async () => {
    modelManager.checkModelExists.mockRejectedValueOnce(new Error("Storage unavailable"));

    const { getByText } = render(<App />);

    await waitFor(() => {
      expect(getByText("Download")).toBeTruthy();
    });
  });
});

