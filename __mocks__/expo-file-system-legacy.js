module.exports = {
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
};

