import React from "react";
import { render, waitFor, fireEvent } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ChatScreen from "../../src/screen/chatbotscreen";

jest.mock("../../src/utils/llamaService", () => ({
  loadModel: jest.fn(async () => undefined),
  generateResponse: jest.fn(async (prompt) => `Echo: ${prompt}`),
  stopGeneration: jest.fn(async () => undefined),
}));

describe("Integration: Chat Session Persistence (AsyncStorage)", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it("initializes a blank session on first launch and saves it to AsyncStorage", async () => {
    const { getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const raw = await AsyncStorage.getItem("aria_sessions_v2");
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].messages).toEqual([]);
  });

  it("preserves existing sessions on reload and creates a new blank session", async () => {
    const existing = [
      {
        id: "1700000000000",
        messages: [
          { id: "1700000000001", text: "Previous chat", sender: "user" },
        ],
      },
    ];
    await AsyncStorage.setItem("aria_sessions_v2", JSON.stringify(existing));

    const { getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const raw = await AsyncStorage.getItem("aria_sessions_v2");
    const parsed = JSON.parse(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].messages[0].text).toBe("Previous chat");
    expect(parsed[1].messages).toEqual([]);
  });

  it("recovers gracefully when stored AsyncStorage JSON is corrupted", async () => {
    await AsyncStorage.setItem("aria_sessions_v2", "{not valid json");

    const { getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const raw = await AsyncStorage.getItem("aria_sessions_v2");
    const parsed = JSON.parse(raw);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(1);
  });

  it("persists sent user and bot messages to AsyncStorage", async () => {
    const { getByPlaceholderText, getByText } = render(<ChatScreen />);

    await waitFor(() => {
      expect(getByText("How can I assist you?")).toBeTruthy();
    });

    const input = getByPlaceholderText("Message Kintlo AI…");
    fireEvent.changeText(input, "Save me");
    fireEvent(input, "submitEditing");

    await waitFor(() => {
      expect(getByText("Save me")).toBeTruthy();
      expect(getByText("Echo: Save me")).toBeTruthy();
    });

    const raw = await AsyncStorage.getItem("aria_sessions_v2");
    const parsed = JSON.parse(raw);
    const msgs = parsed[0].messages;
    expect(msgs.some((m) => m.sender === "user" && m.text === "Save me")).toBe(true);
    expect(msgs.some((m) => m.sender === "bot" && m.text.includes("Echo: Save me"))).toBe(true);
  });
});

