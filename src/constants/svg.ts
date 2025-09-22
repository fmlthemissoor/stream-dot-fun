const SVG_SIZE = 48;

export const CHECKBOX_CHECKED_SVG_STRING =
  // eslint-disable-next-line max-len
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" id="Check-Box--Streamline-Outlined-Material" height="${SVG_SIZE}" width="${SVG_SIZE}"><desc>Check Box Streamline Icon: https://streamlinehq.com</desc><g id="check-box"><path id="Vector" d="M10.475 15.975 17.7 8.75l-1.075 -1.075 -6.15 6.15L7.5 10.85l-1.075 1.075 4.05 4.05ZM4.5 21c-0.4 0 -0.75 -0.15 -1.05 -0.45 -0.3 -0.3 -0.45 -0.65 -0.45 -1.05V4.5c0 -0.4 0.15 -0.75 0.45 -1.05C3.75 3.15 4.1 3 4.5 3h15c0.4 0 0.75 0.15 1.05 0.45 0.3 0.3 0.45 0.65 0.45 1.05v15c0 0.4 -0.15 0.75 -0.45 1.05 -0.3 0.3 -0.65 0.45 -1.05 0.45H4.5Zm0 -1.5h15V4.5H4.5v15Z" fill="#000000" stroke-width="0.5"></path></g></svg>`;

export const CHECKBOX_EMPTY_SVG_STRING =
  // eslint-disable-next-line max-len
  `<svg id="Checkbox--Streamline-Carbon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" height="${SVG_SIZE}" width="${SVG_SIZE}"><desc>Checkbox Streamline Icon: https://streamlinehq.com</desc><defs></defs><title>checkbox</title><path d="M13 2H3a1 1 0 0 0 -1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1 -1V3a1 1 0 0 0 -1 -1ZM3 13V3h10v10Z" fill="#000000" stroke-width="0.5"></path><path id="_Transparent_Rectangle_" d="M0 0h16v16H0Z" fill="none" stroke-width="0.5"></path></svg>`;

export const checkboxCheckedSvg = (size = SVG_SIZE) =>
  CHECKBOX_CHECKED_SVG_STRING.replace(`height="${SVG_SIZE}"`, `height="${size}"`).replace(
    `width="${SVG_SIZE}"`,
    `width="${size}"`,
  );
export const checkboxEmptySvg = (size = SVG_SIZE) =>
  CHECKBOX_EMPTY_SVG_STRING.replace(`height="${SVG_SIZE}"`, `height="${size}"`).replace(
    `width="${SVG_SIZE}"`,
    `width="${size}"`,
  );

// Viewer count icon (eye/people icon)
export const VIEWER_ICON_SVG_STRING = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" height="16" width="16"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" fill="currentColor"/></svg>`;

// Market cap icon (chart bars icon)
export const MARKET_CAP_ICON_SVG_STRING = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" height="16" width="16"><path d="M3 13h2v8H3v-8zm4-6h2v14H7V7zm4-4h2v18h-2V3zm4 9h2v9h-2v-9zm4-3h2v12h-2V9z" fill="currentColor"/></svg>`;

export const viewerIconSvg = (size = 16) =>
  VIEWER_ICON_SVG_STRING.replace(`height="16"`, `height="${size}"`).replace(`width="16"`, `width="${size}"`);

export const marketCapIconSvg = (size = 16) =>
  MARKET_CAP_ICON_SVG_STRING.replace(`height="16"`, `height="${size}"`).replace(`width="16"`, `width="${size}"`);
