// Jest global setup for OfflineChatbotApp

// Mock AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// Mock expo-file-system/legacy explicitly (overrides jest-expo v58 preset default)
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///mock/documents/",
  getInfoAsync: jest.fn(async () => ({ exists: false, size: 0 })),
  createDownloadResumable: jest.fn((url, uri, options, callback) => ({
    downloadAsync: jest.fn(async () => {
      if (callback) {
        callback({ totalBytesWritten: 50, totalBytesExpectedToWrite: 100 });
        callback({ totalBytesWritten: 100, totalBytesExpectedToWrite: 100 });
      }
      return { uri };
    }),
  })),
  deleteAsync: jest.fn(async () => undefined),
  readAsStringAsync: jest.fn(async () => "Sample document text"),
}));

// Mock expo-document-picker
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: jest.fn(async () => ({
    canceled: true,
    assets: [],
  })),
}));

// Mock expo-speech-recognition
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: {
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
  useSpeechRecognitionEvent: jest.fn(),
}));

// Mock expo-clipboard
jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ""),
}));

// Mock SafeAreaProvider / SafeAreaView so components render predictably in Jest
jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  const { View } = require("react-native");
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }) => React.createElement(View, { testID: "safe-area-provider" }, children),
    SafeAreaView: ({ children, style, ...rest }) =>
      React.createElement(View, { style, ...rest }, children),
    SafeAreaInsetsContext: React.createContext(insets),
    SafeAreaFrameContext: React.createContext(frame),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
  };
});

// Mock global alert used in DownloadScreen.js
global.alert = jest.fn();

// Silence noisy console logs during test runs while still allowing spy assertions
beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

