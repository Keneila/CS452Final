/* The three color themes from Profile > Appearance (model/appearance.js). The values are the same
   as the CSS variables in ../style.css; keep the two in step when changing a color. */
export const THEME_COLORS = {
  warm: {
    dark: false, ink: '#3B1F2B', plum: '#5A1838', pri: '#A44849', priD: '#8E3B3D', terra: '#C9806A', peach: '#EFBE93', peach2: '#F7D9BE',
    bg: '#FFF6EE', card: '#FFFFFF', line: '#F0D9C6', chipline: '#E3C3AC', muted: '#75535F', soft: '#FCEBDD', rose: '#F9E1DA',
    phPeriod: '#A44849', phFol: '#7FA36E', phOv: '#E3A23B', phLut: '#6E4462', ovSoft: '#F8E2B8', ok: '#2F7A5B', okSoft: '#E4EEDD',
    onPri: '#FFFFFF', onPeriod: '#FFFFFF', strong: '#5A1838', onStrong: '#FFFFFF', scrim: 'rgba(59, 31, 43, 0.45)',
    sandSub: '#5A3440', sandMuted: '#6B4651', sandTile: '#F7D9BE', phPeriodTint: '#F9E1DA', phFolTint: '#E7F0E1', phOvTint: '#F8E2B8', phLutTint: '#EFE3EC',
    pain1: '#F2C3A8', pain2: '#CF7A63', pain3: '#7E2F3C', onPain3: '#FFFFFF'
  },
  tide: {
    dark: false, ink: '#12303A', plum: '#0E4A57', pri: '#1D7A8A', priD: '#16606D', terra: '#6FB0BC', peach: '#BFE3EA', peach2: '#D5ECEF',
    bg: '#F1F7F7', card: '#FFFFFF', line: '#D2E4E4', chipline: '#B9D3D4', muted: '#4C6670', soft: '#E2F0EF', rose: '#F6DDE4',
    phPeriod: '#C04A6B', phFol: '#4FA08E', phOv: '#9FD1DD', phLut: '#3D4F8F', ovSoft: '#DCEFF3', ok: '#2F7A5B', okSoft: '#E1F1EA',
    onPri: '#FFFFFF', onPeriod: '#FFFFFF', strong: '#0E4A57', onStrong: '#FFFFFF', scrim: 'rgba(18, 48, 58, 0.45)',
    sandSub: '#2E5560', sandMuted: '#4C6670', sandTile: '#DCEEEE', phPeriodTint: '#F8E3EA', phFolTint: '#E3F2EE', phOvTint: '#E8F5F8', phLutTint: '#E3E7F4',
    pain1: '#CFE7EC', pain2: '#6FB0BC', pain3: '#0E4A57', onPain3: '#FFFFFF'
  },
  midnight: {
    dark: true, ink: '#E6EEF8', plum: '#D6E6FF', pri: '#7CC4E8', priD: '#9AD4F0', terra: '#5B8DB8', peach: '#2A4466', peach2: '#24385A',
    bg: '#0F1724', card: '#172236', line: '#26344D', chipline: '#34466A', muted: '#A7B6CB', soft: '#1E2C44', rose: '#3B2433',
    phPeriod: '#EE7B96', phFol: '#5CC4A9', phOv: '#B9E3F6', phLut: '#8E98F0', ovSoft: '#1F3A4A', ok: '#6FD0A6', okSoft: '#17352C',
    onPri: '#0F1724', onPeriod: '#0F1724', strong: '#2E4A72', onStrong: '#E6EEF8', scrim: 'rgba(0, 0, 0, 0.6)',
    sandSub: '#A7B6CB', sandMuted: '#A7B6CB', sandTile: '#22324D', phPeriodTint: '#2C1F2B', phFolTint: '#18302D', phOvTint: '#1A2E3A', phLutTint: '#1F2340',
    pain1: '#2A4466', pain2: '#5B8DB8', pain3: '#D6E6FF', onPain3: '#0F1724'
  }
};

export function colorsFor(theme) { return THEME_COLORS[theme] || THEME_COLORS.warm; }
