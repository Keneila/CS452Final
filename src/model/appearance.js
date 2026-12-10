/* Color themes a person can pick in Profile > Appearance. The colors themselves are CSS variables in
   style.css (:root for Warm, :root[data-theme="tide"] and :root[data-theme="midnight"]). */

export const THEMES = [
  { id: 'warm', name: 'Warm', desc: 'Cream and brick, the original look', swatches: ['#FFF6EE', '#A44849', '#5A1838', '#7FA36E'] },
  { id: 'tide', name: 'Tide', desc: 'Sea glass and deep teal', swatches: ['#F1F7F7', '#1D7A8A', '#0E4A57', '#C04A6B'] },
  { id: 'midnight', name: 'Midnight', desc: 'Cool dark mode, easier on the eyes at night', swatches: ['#0F1724', '#7CC4E8', '#D6E6FF', '#EE7B96'] }
];

export const DEFAULT_THEME = 'warm';

export function isTheme(id) { return THEMES.some((t) => t.id === id); }

/** Browser bar color for each theme (index.html's theme-color). */
export const THEME_BAR_COLOR = { warm: '#A44849', tide: '#0E4A57', midnight: '#0F1724' };
