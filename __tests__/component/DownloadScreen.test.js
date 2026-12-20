import React from "react";
import { Alert } from "react-native";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import DownloadScreen from "../../src/screen/DownloadScreen";
import { downloadModel } from "../../src/utils/modelManager";

jest.mock("../../src/utils/modelManager", () => ({
  downloadModel: jest.fn(),
}));

describe("Component: DownloadScreen.js", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders initial idle state with model info and Begin Download button", () => {
    const { getByText } = render(<DownloadScreen onComplete={jest.fn()} />);

    expect(getByText("KINTLO AI · OFFLINE AI")).toBeTruthy();
    expect(getByText("Kintlo AI")).toBeTruthy();
    expect(getByText("Qwen3 0.6B · Q4_K_M")).toBeTruthy();
    expect(getByText("Download")).toBeTruthy();
    expect(getByText("Private")).toBeTruthy();
    expect(getByText("No Cloud")).toBeTruthy();
    expect(getByText("Fast")).toBeTruthy();
  });

  it("handles successful download and calls onComplete when Next is tapped", async () => {
    const onComplete = jest.fn();
    downloadModel.mockImplementationOnce(async (onProgress) => {
      onProgress(0.5);
      onProgress(1);
      return "file:///mock/documents/tinyllama.gguf";
    });

    const { getByText } = render(<DownloadScreen onComplete={onComplete} />);
    fireEvent.press(getByText("Download"));

    await waitFor(() => {
      expect(getByText("Next")).toBeTruthy();
    });

    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.press(getByText("Next"));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("shows alert when download fails", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    downloadModel.mockResolvedValueOnce(null);

    const { getByText } = render(<DownloadScreen onComplete={jest.fn()} />);
    fireEvent.press(getByText("Download"));

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Download Failed",
        "Please check your internet connection and try again."
      );
    });
    expect(getByText("Download")).toBeTruthy();
  });
});

