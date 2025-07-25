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
