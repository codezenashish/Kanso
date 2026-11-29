import type { IconSvgElement } from '@hugeicons/react';
import { iconSizes, iconStrokeWidth, type IconSize } from '@/lib/icon-style';

const svgNamespace = 'http://www.w3.org/2000/svg';

export function createIconElement(icon: IconSvgElement, size: IconSize = 'regular'): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(iconSizes[size]));
  svg.setAttribute('height', String(iconSizes[size]));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  for (const [tag, attributes] of icon) {
    const element = document.createElementNS(svgNamespace, tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (name === 'key' || name === 'strokeWidth') continue;
      const attribute = name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
      element.setAttribute(attribute, String(value));
    }
    if (attributes.stroke !== undefined) {
      element.setAttribute('stroke-width', String(iconStrokeWidth));
    }
    svg.appendChild(element);
  }

  return svg;
}
