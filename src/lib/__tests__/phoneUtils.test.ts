import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildResultWhatsAppUrl,
  normalizeEgyptianPhone,
  toWhatsAppEgyptNumber,
  validateEgyptianPhone,
} from "../phoneUtils";

describe("normalizeEgyptianPhone", () => {
  it("accepts valid 11-digit Egyptian mobile prefixes", () => {
    assert.equal(normalizeEgyptianPhone("01012345678"), "01012345678");
    assert.equal(normalizeEgyptianPhone("01112345678"), "01112345678");
    assert.equal(normalizeEgyptianPhone("01212345678"), "01212345678");
    assert.equal(normalizeEgyptianPhone("01512345678"), "01512345678");
  });

  it("strips spaces, dashes, and parentheses", () => {
    assert.equal(normalizeEgyptianPhone("010-1234-5678"), "01012345678");
    assert.equal(normalizeEgyptianPhone(" 011 123 456 78 "), "01112345678");
  });

  it("normalizes Arabic-Indic and Persian numerals", () => {
    assert.equal(normalizeEgyptianPhone("٠١٠١٢٣٤٥٦٧٨"), "01012345678");
    assert.equal(normalizeEgyptianPhone("۰۱۲۱۲۳۴۵۶۷۸"), "01212345678");
  });

  it("handles +20, 20, and 0020 prefixes with or without leading zero", () => {
    assert.equal(normalizeEgyptianPhone("+201012345678"), "01012345678");
    assert.equal(normalizeEgyptianPhone("+20 01012345678"), "01012345678");
    assert.equal(normalizeEgyptianPhone("201512345678"), "01512345678");
    assert.equal(normalizeEgyptianPhone("00201112345678"), "01112345678");
    assert.equal(normalizeEgyptianPhone("0020 01212345678"), "01212345678");
  });

  it("rejects invalid prefixes, lengths, and empty values", () => {
    assert.equal(normalizeEgyptianPhone(""), null);
    assert.equal(normalizeEgyptianPhone("01312345678"), null);
    assert.equal(normalizeEgyptianPhone("02012345678"), null);
    assert.equal(normalizeEgyptianPhone("0101234567"), null);
    assert.equal(normalizeEgyptianPhone("010123456789"), null);
    assert.equal(normalizeEgyptianPhone("not-a-phone"), null);
  });

  it("distinguishes too-short, too-long, and invalid-prefix phone errors", () => {
    const tooLong = validateEgyptianPhone("010123456789", "رقم واتساب ولي الأمر");
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) {
      assert.equal(tooLong.reason, "TOO_LONG");
      assert.equal(tooLong.digitCount, 12);
      assert.match(tooLong.error, /12/);
      assert.match(tooLong.error, /11/);
    }

    const tooShort = validateEgyptianPhone("010123456", "رقم واتساب ولي الأمر");
    assert.equal(tooShort.ok, false);
    if (!tooShort.ok) {
      assert.equal(tooShort.reason, "TOO_SHORT");
      assert.equal(tooShort.digitCount, 9);
      assert.match(tooShort.error, /9/);
    }

    const badPrefix = validateEgyptianPhone("01312345678", "رقم واتساب ولي الأمر");
    assert.equal(badPrefix.ok, false);
    if (!badPrefix.ok) {
      assert.equal(badPrefix.reason, "INVALID_PREFIX");
      assert.match(badPrefix.error, /010/);
      assert.match(badPrefix.error, /015/);
    }
  });
});

describe("WhatsApp helpers", () => {
  it("converts normalized local phone to WhatsApp format", () => {
    assert.equal(toWhatsAppEgyptNumber("01012345678"), "201012345678");
    assert.equal(toWhatsAppEgyptNumber("201012345678"), "201012345678");
  });

  it("builds WhatsApp result share URL with optional results link and pending note", () => {
    const url = buildResultWhatsAppUrl({
      phone: "+20 01012345678",
      studentName: "أحمد محمد",
      quizTitle: "Unit 1 Quiz",
      totalScore: 8,
      maxScore: 10,
      percentage: 80,
      gradingStatus: "PENDING_REVIEW",
      resultsUrl: "https://example.com/quizzes/results?phone=01012345678",
    });

    assert.match(url, /^https:\/\/wa\.me\/201012345678\?text=/);
    const decoded = decodeURIComponent(url.split("text=")[1]);
    assert.match(decoded, /أحمد محمد/);
    assert.match(decoded, /Unit 1 Quiz/);
    assert.match(decoded, /8 \/ 10/);
    assert.match(decoded, /مبدئية/);
    assert.match(decoded, /https:\/\/example\.com\/quizzes\/results\?phone=01012345678/);
  });

  it("omits pending note and details link when graded and no resultsUrl provided", () => {
    const url = buildResultWhatsAppUrl({
      phone: "01112345678",
      studentName: "سارة علي",
      quizTitle: "Exam 1",
      totalScore: 10,
      maxScore: 10,
      percentage: 100,
      gradingStatus: "AUTO_GRADED",
    });
    const decoded = decodeURIComponent(url.split("text=")[1]);
    assert.doesNotMatch(decoded, /مبدئية/);
    assert.doesNotMatch(decoded, /تفاصيل النتيجة/);
  });
});
