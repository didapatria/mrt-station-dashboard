import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shrinkPhoto } from "@/lib/avatar";

const file = new File(["x"], "photo.jpg", { type: "image/jpeg" });
const sizes: string[] = [];
const encode = vi.fn<(type: string, quality: number) => string>();

beforeEach(() => {
  sizes.length = 0;
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4000, height: 3000, close: vi.fn() })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn(), fillRect: vi.fn() } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (this: HTMLCanvasElement, type, quality) {
    sizes.push(`${this.width}x${this.height}`);
    return encode(type!, quality as number);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shrinkPhoto", () => {
  it("makes a WebP of at most 512 pixels a side", async () => {
    encode.mockReturnValue("data:image/webp;base64,small");
    expect(await shrinkPhoto(file)).toBe("data:image/webp;base64,small");
    expect(sizes).toEqual(["512x384"]);
  });

  it("compresses more, then gets smaller, until the picture is light enough", async () => {
    encode.mockImplementation((type) => `data:${type};base64,${"A".repeat(sizes.length < 3 ? 90_000 : 10)}`);
    expect((await shrinkPhoto(file)).length).toBeLessThan(70_000);
    expect(sizes).toEqual(["512x384", "512x384", "256x192"]);
  });

  it("falls back to JPEG where the browser cannot write WebP", async () => {
    encode.mockImplementation((type) => `data:image/${type === "image/webp" ? "png" : "jpeg"};base64,x`);
    expect(await shrinkPhoto(file)).toBe("data:image/jpeg;base64,x");
  });

  it("rejects a file that is no picture", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("cannot decode")));
    await expect(shrinkPhoto(file)).rejects.toThrow("cannot decode");
  });
});
