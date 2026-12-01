import {
  backupFileName,
  backupsToDelete,
  checkRestorable,
  formatBackupTime,
  formatFileSize,
  isBackupDue,
  parseAutoBackupFrequency,
} from "@/lib/backupFiles";

describe("backupFileName", () => {
  it("uses local date and time with zero padding", () => {
    expect(backupFileName(new Date(2026, 0, 5, 9, 7))).toBe("dompetku-2026-01-05-0907.db");
    expect(backupFileName(new Date(2026, 10, 29, 15, 30))).toBe("dompetku-2026-11-29-1530.db");
  });
});

describe("backupsToDelete", () => {
  it("keeps the newest N and returns the rest", () => {
    expect(backupsToDelete(["a", "b", "c", "d", "e", "f", "g"], 5)).toEqual(["f", "g"]);
  });

  it("returns nothing when there are N or fewer", () => {
    expect(backupsToDelete(["a", "b", "c"], 5)).toEqual([]);
    expect(backupsToDelete([], 5)).toEqual([]);
  });
});

describe("formatBackupTime", () => {
  it("formats in local time", () => {
    const local = new Date(2026, 10, 29, 8, 5);
    expect(formatBackupTime(local.toISOString())).toBe("29 Nov 2026, 08:05");
  });
});

describe("formatFileSize", () => {
  it("picks B, KB or MB", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(245760)).toBe("240 KB");
    expect(formatFileSize(1572864)).toBe("1.5 MB");
  });
});

describe("checkRestorable", () => {
  it("accepts the same or an older version", () => {
    expect(checkRestorable(14, true, 14)).toBeNull();
    expect(checkRestorable(9, true, 14)).toBeNull();
  });

  it("rejects a newer version", () => {
    expect(checkRestorable(15, true, 14)).toMatch(/newer version/);
  });

  it("rejects files that are not a Dompetku database", () => {
    expect(checkRestorable(14, false, 14)).toMatch(/not a valid/);
    expect(checkRestorable(0, true, 14)).toMatch(/not a valid/);
  });
});

describe("parseAutoBackupFrequency", () => {
  it("accepts known values", () => {
    expect(parseAutoBackupFrequency("off")).toBe("off");
    expect(parseAutoBackupFrequency("daily")).toBe("daily");
    expect(parseAutoBackupFrequency("monthly")).toBe("monthly");
  });

  it("falls back to weekly for empty or unknown values", () => {
    expect(parseAutoBackupFrequency(null)).toBe("weekly");
    expect(parseAutoBackupFrequency("yearly")).toBe("weekly");
  });
});

describe("isBackupDue", () => {
  const now = new Date(2026, 11, 8, 10, 0);

  it("is never due when off", () => {
    expect(isBackupDue("off", null, now)).toBe(false);
  });

  it("is due when there was no backup yet", () => {
    expect(isBackupDue("weekly", null, now)).toBe(true);
  });

  it("weekly: due after 7 days, not before", () => {
    expect(isBackupDue("weekly", new Date(2026, 11, 1, 10, 0), now)).toBe(true);
    expect(isBackupDue("weekly", new Date(2026, 11, 1, 10, 1), now)).toBe(false);
  });

  it("daily and monthly use 1 and 30 days", () => {
    expect(isBackupDue("daily", new Date(2026, 11, 7, 10, 0), now)).toBe(true);
    expect(isBackupDue("daily", new Date(2026, 11, 7, 12, 0), now)).toBe(false);
    expect(isBackupDue("monthly", new Date(2026, 10, 8, 10, 0), now)).toBe(true);
    expect(isBackupDue("monthly", new Date(2026, 10, 20, 10, 0), now)).toBe(false);
  });
});
