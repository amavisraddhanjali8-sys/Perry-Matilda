import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SERVICES_HERO_CMS,
  createBlankServicesHeroSlide,
  getActiveServicesHeroSlides,
  isSafeServicesMediaSrc,
  normalizeServicesHeroCms,
  reorderServicesHeroSlides,
  resolveSlideStepIndex,
} from "./servicesHeroSlidesHelpers";

test("isSafeServicesMediaSrc accepts relative paths and http(s) URLs, rejects unsafe schemes", () => {
  assert.equal(isSafeServicesMediaSrc("/assets/homeslider/showcase-architectural.mp4"), true);
  assert.equal(isSafeServicesMediaSrc("https://cdn.example.com/clip.mp4"), true);
  assert.equal(isSafeServicesMediaSrc("javascript:alert(1)"), false);
  assert.equal(isSafeServicesMediaSrc("//evil.example.com/x.png"), false);
  assert.equal(isSafeServicesMediaSrc(""), false);
});

test("normalizeServicesHeroCms sanitizes slides, infers video type, and clamps settings", () => {
  const result = normalizeServicesHeroCms({
    autoRotateMs: 500,
    transitionStyle: "glide",
    overlayOpacity: 2.5,
    slides: [
      { id: "v1", src: "/uploads/tour.mp4", title: "Tour Video" },
      { id: "bad", src: "javascript:alert(1)", title: "Blocked" },
      { id: "v1", mediaType: "image", src: "/uploads/photo.jpg", title: "Dup ID Photo", isActive: false },
    ],
  });

  assert.equal(result.autoRotateMs, 2500);
  assert.equal(result.transitionStyle, "glide");
  assert.equal(result.overlayOpacity, 0.88);
  assert.equal(result.slides.length, 2);
  assert.equal(result.slides[0].mediaType, "video");
  assert.equal(result.slides[1].id, "v1-2");
  assert.equal(result.slides[1].isActive, false);
  assert.equal(getActiveServicesHeroSlides(result).length, 1);
});

test("normalizeServicesHeroCms falls back to defaults when no valid slides are provided", () => {
  const result = normalizeServicesHeroCms({ slides: [{ src: "" }] });
  assert.equal(result.slides.length, DEFAULT_SERVICES_HERO_CMS.slides.length);
  assert.equal(result.slides.some((s) => s.mediaType === "video"), true);
  assert.equal(result.slides.some((s) => s.mediaType === "image"), true);
});

test("reorderServicesHeroSlides moves slides cleanly and ignores out-of-range moves", () => {
  const slides = [
    createBlankServicesHeroSlide("image"),
    createBlankServicesHeroSlide("video"),
    createBlankServicesHeroSlide("image"),
  ];
  const moved = reorderServicesHeroSlides(slides, 0, 2);
  assert.equal(moved[2].id, slides[0].id);
  assert.equal(moved[0].id, slides[1].id);
  assert.deepEqual(reorderServicesHeroSlides(slides, -1, 1), slides);
});

test("resolveSlideStepIndex wraps cleanly in both directions", () => {
  assert.equal(resolveSlideStepIndex(0, -1, 4), 3);
  assert.equal(resolveSlideStepIndex(3, 1, 4), 0);
  assert.equal(resolveSlideStepIndex(1, 1, 4), 2);
  assert.equal(resolveSlideStepIndex(0, 1, 0), 0);
});
