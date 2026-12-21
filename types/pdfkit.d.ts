declare module "pdfkit" {
  import type { EventEmitter } from "node:events";

  interface PDFKitDocument extends EventEmitter {
    page: {
      width: number;
      height: number;
    };
    y: number;
    x: number;
    fontSize(size: number): this;
    font(src: string): this;
    fillColor(color: string): this;
    text(
      text: string,
      x?: number | Record<string, unknown>,
      y?: number | Record<string, unknown>,
      options?: Record<string, unknown>
    ): this;
    moveDown(lines?: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    lineWidth(w: number): this;
    stroke(color?: string): this;
    rect(x: number, y: number, w: number, h: number): this;
    fill(color?: string): this;
    end(): void;
  }

  interface PDFDocumentConstructor {
    new (options?: Record<string, unknown>): PDFKitDocument;
  }

  const PDFDocument: PDFDocumentConstructor;
  export default PDFDocument;
}
