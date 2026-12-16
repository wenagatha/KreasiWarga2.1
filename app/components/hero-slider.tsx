"use client";

import { useEffect, useState } from "react";

const slides = [
  {
    src: "/images/kreasiwarga/hero.jpg",
    alt: "Ilustrasi warga dari berbagai usia memegang poster karya bersama di depan gapura RT/RW",
    width: 1400,
    height: 764,
  },
  {
    src: "/images/kreasiwarga/poster-2.jpg",
    alt: "Ilustrasi warga bergotong royong membangun rumah adat",
    width: 768,
    height: 1024,
  },
  {
    src: "/images/kreasiwarga/poster-3.jpg",
    alt: "Ilustrasi warga merayakan kemerdekaan bersama",
    width: 768,
    height: 1024,
  },
];

export function HeroSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);

  useEffect(() => {
    if (isHovered || hasFocus || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [activeIndex, hasFocus, isHovered]);

  return (
    <div
      className="hero-art rise d2"
      role="region"
      aria-label="Galeri ilustrasi KreasiWarga"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={() => setHasFocus(false)}
    >
      <span className="sticker s1">Gratis ikut!</span>
      {slides.map((slide, index) => (
        <div
          className={`hero-slide${index === activeIndex ? " is-active" : ""}`}
          aria-hidden={index !== activeIndex}
          key={slide.src}
        >
          <img
            src={slide.src}
            width={slide.width}
            height={slide.height}
            alt={slide.alt}
            loading={index === 0 ? "eager" : "lazy"}
          />
        </div>
      ))}
      <div className="hero-dots" role="group" aria-label="Pilih ilustrasi">
        {slides.map((slide, index) => (
          <button
            type="button"
            className={index === activeIndex ? "is-active" : undefined}
            aria-label={`Tampilkan ilustrasi ${index + 1}`}
            aria-current={index === activeIndex ? "true" : undefined}
            key={slide.src}
            onClick={() => setActiveIndex(index)}
          />
        ))}
      </div>
    </div>
  );
}
