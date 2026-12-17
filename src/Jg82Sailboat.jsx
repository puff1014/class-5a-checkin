import { useLayoutEffect, useRef } from 'react';

export default function Jg82Sailboat() {
  const mark = useRef(null);
  const boat = useRef(null);

  useLayoutEffect(() => {
    const brandmark = mark.current;
    const brand = brandmark.parentElement;
    const text = brand.querySelector('.jg82-brand-text');
    const title = text.querySelector('h1');
    const motto = text.querySelector('p');

    function alignSailboat() {
      const box = brandmark.getBoundingClientRect();
      if (!box.height) return;
      const shape = boat.current.getBBox();
      const top = title.getBoundingClientRect().top + 4;
      const bottom = motto.getBoundingClientRect().bottom - 3;
      const peak = Math.max(1, (bottom - top) / (shape.height * box.height / 64));
      const center = box.top + box.height * .49;
      const shapeOffset = ((shape.y + shape.height / 2) / 64 - .49) * box.height * peak;
      brandmark.style.setProperty('--jg82-boat-peak', peak);
      brandmark.style.setProperty('--jg82-boat-lift', `${(top + bottom) / 2 - center - shapeOffset}px`);
      brandmark.style.setProperty('--jg82-version-top', `${bottom + 3 - box.top}px`);
    }

    const resizeObserver = new ResizeObserver(alignSailboat);
    resizeObserver.observe(text);
    resizeObserver.observe(brandmark);
    alignSailboat();
    return () => resizeObserver.disconnect();
  }, []);

  return (
    <div className="jg82-brandmark" ref={mark}>
      <svg ref={boat} className="jg82-sailboat" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M33 5v36" stroke="#155179" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M34 6h17l-5 5 5 5H34z" fill="#eab84d"/>
        <path d="M29 14 12 37h17z" fill="#2a83be"/>
        <path d="m37 19 13 18H37z" fill="#85c7e5"/>
        <path d="M8 40h48l-7 12H17z" fill="#126995"/>
        <path d="M5 53c4 0 5-3 9-3s5 3 9 3 5-3 9-3 5 3 9 3 5-3 9-3 5 3 9 3M11 59c4 0 5-2 9-2s5 2 9 2 5-2 9-2 5 2 9 2 5-2 9-2" fill="none" stroke="#2cae9b" strokeWidth="2.6" strokeLinecap="round"/>
      </svg>
      <time className="jg82-version" dateTime="2026-12-09">12.09.26</time>
    </div>
  );
}
