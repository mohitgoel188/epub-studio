// Stands in for foliate-js/pdf.js, which drags in PDF.js. EPUB Studio opens EPUB files only.
export const makePDF = async (): Promise<never> => {
  throw new Error("PDF files are not supported by EPUB Studio.");
};
