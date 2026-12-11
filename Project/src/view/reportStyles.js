/* The reports' styles, for printing them outside the website (the phone app prints the same HTML
   through expo-print). Every rule here is copied exactly from style.css, and tests/reportStyles.test.js
   checks that they still match, so change both together. */

/** Rules shared with style.css (.rp, .fr-, .hr- classes). */
export const REPORT_RULES = `
.rp { background: #FFFFFF; color: #1F1A1C; border: 1px solid var(--line); border-radius: 18px; padding: 20px 18px; display: flex; flex-direction: column; gap: 18px; font-size: 14px; line-height: 1.45; }
.rp-head { display: flex; flex-direction: column; gap: 4px; border-bottom: 2px solid #1F1A1C; padding-bottom: 12px; }
.rp-kicker { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6B5A60; }
.rp-head h1 { font-size: 22px; color: #1F1A1C; }
.rp-head h1 span { font-weight: 500; color: #6B5A60; }
.rp-fine { font-size: 12px; color: #6B5A60; }
.rp-sec { display: flex; flex-direction: column; gap: 8px; break-inside: avoid; }
.rp-sec h2 { font-size: 16px; color: #1F1A1C; border-bottom: 1px solid #D9CCD0; padding-bottom: 4px; }
.rp-empty { color: #6B5A60; }
.rp-glance { margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px; }
.rp-glance dt { font-size: 12px; font-weight: 700; color: #6B5A60; }
.rp-glance dd { margin: 0; display: flex; flex-direction: column; }
.rp-glance dd span { font-size: 12px; color: #6B5A60; }
.rp-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.rp-table caption { text-align: left; font-size: 12px; color: #6B5A60; padding-bottom: 6px; caption-side: top; }
.rp-table th, .rp-table td { text-align: left; padding: 6px 6px 6px 0; border-bottom: 1px solid #E6DCDF; vertical-align: top; }
.rp-table thead th { font-size: 12px; color: #6B5A60; border-bottom: 1.5px solid #1F1A1C; }
.rp-table tbody th { font-weight: 600; white-space: nowrap; }
.rp-list { margin: 0; display: flex; flex-direction: column; }
.rp-list div { display: grid; grid-template-columns: 44% minmax(0, 1fr); gap: 8px; padding: 4px 0; border-bottom: 1px solid #E6DCDF; }
.rp-list dt { color: #6B5A60; }
.rp-list dd { margin: 0; }
.rp-lines { display: flex; flex-direction: column; gap: 26px; padding-top: 10px; }
.rp-lines i { display: block; border-bottom: 1px solid #C9BBC0; }
.fr-h3 { font-size: 14px; color: #1F1A1C; margin: 4px 0 0; }
.fr-pats { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; }
.fr-pats ul { margin: 2px 0 0; padding-left: 18px; color: #4A3F43; font-size: 13px; }
.fr-days, .fr-sec { break-inside: auto; }
.fr-pats > li { break-inside: avoid; }
.fr-table th small, .fr-table td small { display: block; color: #6B5A60; font-size: 12px; font-weight: 400; }
.fr-table tbody th span { display: block; }
.fr-table tr { break-inside: avoid; }
.rp-cap { margin: 0; font-size: 12px; color: #6B5A60; }
.rp-scroll { overflow-x: auto; margin: 0 -4px; padding: 0 4px; }
.hr-table { min-width: 520px; }
.hr-table td:nth-child(2) { white-space: nowrap; }
.fr-flag { font-weight: 700; text-decoration: underline; text-decoration-color: #C77D12; text-decoration-thickness: 2px; }
.rp-discuss { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
`;

/** A whole printable document for a report article (reportArticle, foodReportArticle, habitReportArticle). */
export function reportDocument(title, articleHtml) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + title.replace(/[<&]/g, '') + '</title><style>' +
    '@page { margin: 14mm; } html, body { margin: 0; background: #FFFFFF; } body { font-family: -apple-system, Roboto, "Segoe UI", sans-serif; color: #1F1A1C; } h1, h2, h3, p { margin: 0; }' +
    REPORT_RULES +
    '.rp { border: 0; padding: 0; font-size: 11pt; gap: 14px; } .rp-glance { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rp-sec { margin-top: 12px; } .rp-scroll { overflow: visible; margin: 0; padding: 0; } .hr-table { min-width: 0; }' +
    '</style></head><body>' + articleHtml + '</body></html>';
}
