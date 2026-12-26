import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeSpreadsheetCell } from "../spreadsheet";

describe("sanitizeSpreadsheetCell", () => {
  it("prefixes formula-triggering characters with an apostrophe", () => {
    assert.equal(sanitizeSpreadsheetCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(sanitizeSpreadsheetCell("+1+2"), "'+1+2");
    assert.equal(sanitizeSpreadsheetCell("-10"), "'-10");
    assert.equal(sanitizeSpreadsheetCell("@SUM(1,2)"), "'@SUM(1,2)");
    assert.equal(sanitizeSpreadsheetCell("|calc"), "'|calc");
  });

  it("prefixes formula characters preceded by spaces, tab, carriage return, or newline", () => {
    assert.equal(sanitizeSpreadsheetCell(" =HYPERLINK(\"x\")"), "' =HYPERLINK(\"x\")");
    assert.equal(sanitizeSpreadsheetCell("   +CMD()"), "'   +CMD()");
    assert.equal(sanitizeSpreadsheetCell("\t=CMD()"), "'\t=CMD()");
    assert.equal(sanitizeSpreadsheetCell("\r\n+1"), "'\r\n+1");
    assert.equal(sanitizeSpreadsheetCell("\tabc"), "'\tabc");
  });

  it("leaves regular text, Arabic names, phone numbers, and empty strings unchanged", () => {
    assert.equal(sanitizeSpreadsheetCell(""), "");
    assert.equal(sanitizeSpreadsheetCell("أحمد خالد"), "أحمد خالد");
    assert.equal(sanitizeSpreadsheetCell("01012345678"), "01012345678");
    assert.equal(sanitizeSpreadsheetCell("—"), "—");
    assert.equal(sanitizeSpreadsheetCell("Hello = World"), "Hello = World");
  });
});
