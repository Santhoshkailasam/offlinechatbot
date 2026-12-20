import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ChatScreen from "../../src/screen/chatbotscreen";
import { generateResponse, loadModel, stopGeneration } from "../../src/utils/llamaService";

jest.mock("../../src/utils/llamaService", () => ({
  loadModel: jest.fn(async () => undefined),
  generateResponse: jest.fn(async () => "Hello from offline AI!"),
  stopGeneration: jest.fn(async () => undefined),
}));

describe("Component: ChatScreen (chatbotscreen.jsx)", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("renders header, empty state, and calls loadModel on mount", async () => {
    const { getByText, getByPlaceholderText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(loadModel).toHaveBeenCalledTimes(1);
    });

    expect(getByText("Kintlo AI")).toBeTruthy();
    expect(getByText("Offline · assistant")).toBeTruthy();
    expect(getByText("How can I assist you?")).toBeTruthy();
    expect(getByPlaceholderText("Message Kintlo AI…")).toBeTruthy();
  });

  it("toggles between dark and light theme from sidebar", async () => {
    const { getByText, getByLabelText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("Kintlo AI")).toBeTruthy();
    });

    fireEvent.press(getByLabelText("Open chat history"));
    await waitFor(() => {
      expect(getByText("Dark Mode")).toBeTruthy();
      expect(getByText("🌙")).toBeTruthy();
    });

    fireEvent.press(getByText("🌙"));
    await waitFor(() => {
      expect(getByText("Light Mode")).toBeTruthy();
      expect(getByText("☀️")).toBeTruthy();
    });

    fireEvent.press(getByText("☀️"));
    await waitFor(() => {
      expect(getByText("Dark Mode")).toBeTruthy();
      expect(getByText("🌙")).toBeTruthy();
    });
  });

  it("does not send empty or whitespace-only messages", async () => {
    const { getByPlaceholderText } = render(<ChatScreen />);
    const input = getByPlaceholderText("Message Kintlo AI…");

    fireEvent.changeText(input, "   ");
    fireEvent(input, "submitEditing");

    expect(generateResponse).not.toHaveBeenCalled();
  });

  it("sends a message, displays streamed bot response, and supports copying", async () => {
    const copySpy = Clipboard.setStringAsync;
    const { getByPlaceholderText, getByText, getAllByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "Hi AI");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("Hi AI")).toBeTruthy();
      expect(getByText("Hello from offline AI!")).toBeTruthy();
    });

    const copyButtons = getAllByText("content-copy");
    fireEvent.press(copyButtons[0]);
    expect(copySpy).toHaveBeenCalledWith("Hi AI");
  });

  it("creates a new chat when + button is pressed", async () => {
    const { getByPlaceholderText, getByText, getByLabelText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "First message");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("First message")).toBeTruthy();
    });

    fireEvent.press(getByLabelText("New chat"));
    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });
  });

  it("shows error fallback message when generateResponse rejects", async () => {
    generateResponse.mockRejectedValueOnce(new Error("Inference failed"));
    const { getByPlaceholderText, getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "Fail please");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("❌ Unable to process your request at this time.")).toBeTruthy();
    });
  });

  it("allows stopping an in-flight response", async () => {
    let resolveResp;
    generateResponse.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveResp = resolve;
        })
    );

    const { getByPlaceholderText, getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "Wait long");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("stop-circle")).toBeTruthy();
    });

    fireEvent.press(getByText("stop-circle"));
    expect(stopGeneration).toHaveBeenCalledTimes(1);
    resolveResp("Late response that should not overwrite stop");

    await waitFor(() => {
      expect(getByText("⛔ Generation stopped")).toBeTruthy();
    });
  });
});

