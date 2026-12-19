import { isRealDataDeployment } from "../config";

describe("isRealDataDeployment", () => {
  test("is true only when REACT_APP_REAL_DATA is exactly 'true'", () => {
    expect(isRealDataDeployment({ REACT_APP_REAL_DATA: "true" })).toBe(true);
    expect(isRealDataDeployment({ REACT_APP_REAL_DATA: "false" })).toBe(false);
    expect(isRealDataDeployment({ REACT_APP_REAL_DATA: "1" })).toBe(false);
    expect(isRealDataDeployment({})).toBe(false);
  });
});
