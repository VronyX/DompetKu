import { backupFileName, backupsToDelete, formatBackupTime, formatFileSize } from "@/lib/backupFiles";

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
