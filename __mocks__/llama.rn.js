const mockCompletion = jest.fn(async () => ({
  text: "Hello! How can I help you?",
}));

const mockContext = {
  completion: mockCompletion,
};

module.exports = {
  initLlama: jest.fn(async () => mockContext),
  releaseAllLlama: jest.fn(async () => undefined),
  __mockCompletion: mockCompletion,
  __mockContext: mockContext,
};

