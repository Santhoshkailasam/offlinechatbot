import React from "react";
import { render, waitFor } from "@testing-library/react-native";
import App from "../../App";
import * as modelManager from "../../src/utils/modelManager";

jest.mock("../../src/utils/modelManager", () => ({
  checkModelExists: jest.fn(),
  downloadModel: jest.fn(),
}));

describe("Component: App.js", () => {
  it("shows loading indicator while checking model existence", async () => {
    let resolveCheck;
    modelManager.checkModelExists.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCheck = resolve;
      })
    );

    const { UNSAFE_getByType } = render(<App />);
    const { ActivityIndicator } = require("react-native");
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();

    resolveCheck(true);
    await waitFor(() => {
      expect(modelManager.checkModelExists).toHaveBeenCalledTimes(1);
    });
  });
});

