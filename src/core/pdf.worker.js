const { workerData, parentPort } = require("node:worker_threads");
const { ValidationError } = require("../utils/errors");
async function readPdf(base64) {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = Uint8Array.from(Buffer.from(base64, "base64"));
  if (
    data.length > 2000000 ||
    Buffer.from(data.slice(0, 5)).toString() !== "%PDF-"
  )
    throw new ValidationError("Invalid PDF");
  const task = pdf.getDocument({
    standardFontDataUrl:
      require("node:path").dirname(require.resolve("pdfjs-dist/package.json")) +
      "/standard_fonts/",
    data,
    isEvalSupported: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 40) throw Error();
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = (await page.getTextContent()).items
        .map((x) => x.str)
        .join(" ");
      pages.push(text);
      if (pages.join("").length > 100000) throw Error();
    }
    return pages.join("\f").replaceAll("\0", "");
  } catch {
    throw new ValidationError(
      "Cannot extract PDF (max 40 pages, 100000 characters)",
    );
  } finally {
    await task.destroy();
  }
}

readPdf(workerData).then(
  (text) => parentPort.postMessage({ text }),
  () => parentPort.postMessage({ failed: true }),
);
