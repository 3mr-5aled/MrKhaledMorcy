import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createExcelBuffer } from "./excelExport";

describe("createExcelBuffer", () => {
  it("builds multi-sheet xlsx buffers and neutralizes spreadsheet formula injection", async () => {
    const buffer = await createExcelBuffer([
      {
        name: "نتائج الطلاب",
        rightToLeft: true,
        rows: [
          {
            "اسم الطالب": '=HYPERLINK("http://evil.example")',
            ملاحظة: " +CMD|'/C calc'!A0",
            الدرجة: 95,
          },
          {
            "اسم الطالب": "أحمد محمد",
            ملاحظة: "ممتاز",
            الدرجة: 100,
          },
        ],
      },
      {
        name: "Summary",
        rows: [
          ["Session", "=1+1"],
          ["Grade", "ثالثة ثانوي"],
        ],
      },
    ]);

    // Valid ZIP header (PK\x03\x04)
    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");

    const archive = unzipSync(new Uint8Array(buffer));
    const workbookXml = strFromU8(archive["xl/workbook.xml"]);
    expect(workbookXml).toContain("نتائج الطلاب");
    expect(workbookXml).toContain("Summary");

    const sharedStringsXml = strFromU8(archive["xl/sharedStrings.xml"]);
    const sheet1Xml = strFromU8(archive["xl/worksheets/sheet1.xml"]);

    expect(sheet1Xml).toContain('rightToLeft="1"');
    expect(sharedStringsXml).toContain('<t>\'=HYPERLINK("http://evil.example")</t>');
    expect(sharedStringsXml).toContain("<t>' +CMD|'/C calc'!A0</t>");
    expect(sharedStringsXml).toContain("<t>أحمد محمد</t>");
    expect(sharedStringsXml).toContain("<t>'=1+1</t>");
    expect(sharedStringsXml).toContain("<t>ثالثة ثانوي</t>");
  });
});
