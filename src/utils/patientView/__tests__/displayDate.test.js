import { formatDisplayDate } from "../displayDate";

describe("formatDisplayDate", () => {
  it("shows every incoming format as Mon D, YYYY", () => {
    expect(formatDisplayDate("2010-01-23")).toBe("Jan 23, 2010");
    expect(formatDisplayDate("2010/01/23")).toBe("Jan 23, 2010");
    expect(formatDisplayDate("20100123")).toBe("Jan 23, 2010");
    expect(formatDisplayDate("2010/01/23 10:30:00")).toBe("Jan 23, 2010");
    expect(formatDisplayDate("201001231030")).toBe("201001231030");
    expect(formatDisplayDate(new Date(2008, 11, 9))).toBe("Dec 9, 2008");
  });

  it("leaves unknown values readable", () => {
    expect(formatDisplayDate("Unknown")).toBe("Unknown");
    expect(formatDisplayDate("")).toBe("");
    expect(formatDisplayDate(null)).toBe("");
    expect(formatDisplayDate(new Date("nope"))).toBe("Unknown");
    expect(formatDisplayDate("2010-13-01")).toBe("2010-13-01");
  });
});
