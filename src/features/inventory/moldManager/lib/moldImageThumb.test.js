import { describe, expect, it } from "vitest";
import {
  fallbackToFullImage,
  getImageLargePath,
  getImageThumbPath,
} from "./moldUtils";

describe("getImageThumbPath", () => {
  it("maps local mold images to the WebP thumbnail", () => {
    expect(getImageThumbPath("BN61-18055A_nameplate.png")).toBe(
      "/picture/molds/thumbs/BN61-18055A_nameplate.webp",
    );
    expect(getImageThumbPath("/picture/molds/a.b.jpg")).toBe(
      "/picture/molds/thumbs/a.b.webp",
    );
  });

  it("keeps remote / blob / empty values unchanged", () => {
    expect(getImageThumbPath("https://x.test/a.png")).toBe(
      "https://x.test/a.png",
    );
    expect(getImageThumbPath("blob:abc")).toBe("blob:abc");
    expect(getImageThumbPath("/other/a.png")).toBe("/other/a.png");
    expect(getImageThumbPath("")).toBe(null);
  });
});

describe("getImageLargePath", () => {
  it("maps local mold images (relative or absolute) to the 1920px JPEG", () => {
    expect(getImageLargePath("BN61-18055A_nameplate.png")).toBe(
      "/picture/molds/large/BN61-18055A_nameplate.jpg",
    );
    expect(
      getImageLargePath("http://localhost:5173/picture/molds/a.b.jpeg"),
    ).toBe("http://localhost:5173/picture/molds/large/a.b.jpg");
  });

  it("keeps other paths unchanged", () => {
    expect(getImageLargePath("https://x.test/a.png")).toBe(
      "https://x.test/a.png",
    );
    expect(getImageLargePath("/other/a.png")).toBe("/other/a.png");
    expect(getImageLargePath("")).toBe(null);
  });
});

describe("fallbackToFullImage", () => {
  const makeEvent = (src) => {
    const el = {
      dataset: {},
      src,
      getAttribute: () => el.src,
    };
    return { currentTarget: el };
  };

  it("switches to the original image once", () => {
    const ev = makeEvent("/picture/molds/thumbs/a.webp");
    expect(fallbackToFullImage(ev, "/picture/molds/a.png")).toBe(true);
    expect(ev.currentTarget.src).toBe("/picture/molds/a.png");
    expect(fallbackToFullImage(ev, "/picture/molds/a.png")).toBe(false);
  });

  it("does nothing when already showing the original", () => {
    const ev = makeEvent("/picture/molds/a.png");
    expect(fallbackToFullImage(ev, "/picture/molds/a.png")).toBe(false);
  });

  it("walks a fallback list one step per error", () => {
    const ev = makeEvent("/picture/molds/thumbs/a.webp");
    const list = ["/picture/molds/large/a.jpg", "/picture/molds/a.png"];
    expect(fallbackToFullImage(ev, list)).toBe(true);
    expect(ev.currentTarget.src).toBe("/picture/molds/large/a.jpg");
    expect(fallbackToFullImage(ev, list)).toBe(true);
    expect(ev.currentTarget.src).toBe("/picture/molds/a.png");
    expect(fallbackToFullImage(ev, list)).toBe(false);
  });
});
