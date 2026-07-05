module.exports = {
  testEnvironment: "jsdom",
  transform: {
    "^.+\\.(t|j)sx?$": ["ts-jest", { tsconfig: "tsconfig.spec.json" }]
  },
  moduleNameMapper: {
    "^@acl/shared$": "<rootDir>/../../packages/shared/src/index.ts"
  },
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"]
};
