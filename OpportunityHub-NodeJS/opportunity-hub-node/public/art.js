import { categoryInfo } from './icons.js';

// Original, lightweight vector illustrations. All artwork is drawn locally.
const palettes = {
  coral: ['#ffe1ce', '#f4ae8f', '#9f4a31'],
  violet: ['#e5dcff', '#b5a2ef', '#5943a1'],
  blue: ['#d9eaff', '#a3c6f5', '#365d9a'],
  pink: ['#f4def4', '#dcafe3', '#87518d'],
  teal: ['#d0f1e5', '#94d4c0', '#286e5d'],
  amber: ['#ffedc2', '#f4cf7e', '#906224']
};
const objects = {
  'Competitions': `
    <path d="M35 30c-16-5-24 0-23 11 1 13 13 21 31 24l-2-7c-12-2-20-9-21-17-1-6 5-8 15-5z" fill="var(--shade)"/>
    <path d="M87 30c16-5 24 0 23 11-1 13-13 21-31 24l2-7c12-2 20-9 21-17 1-6-5-8-15-5z" fill="var(--shade)"/>
    <path d="M54 73v16l-13 8 20 8 20-8-14-8V73z" fill="var(--mid)"/>
    <path d="m35 25 54 1c-2 34-12 52-27 55-16-4-25-24-27-56z" fill="url(#paint)"/>
    <path d="M35 25c1 27 9 47 24 54-10-18-13-35-14-52z" fill="white" opacity=".4"/>
    <ellipse cx="62" cy="25" rx="27" ry="8" fill="var(--light)"/><ellipse cx="62" cy="25" rx="21" ry="4.5" fill="var(--shade)" opacity=".5"/>
    <path d="m62 38 4 9 10 2-8 7 2 10-8-5-9 5 2-10-7-7 10-2z" fill="white" opacity=".9"/>
    <path d="m35 100 27 10 28-10v9l-28 10-27-10z" fill="var(--shade)"/>
    <path d="m35 100 27-10 28 10-28 10z" fill="var(--mid)"/>
  `,
  'Hackathons': `
    <path d="m15 72 44-25 50 24-45 26z" fill="var(--shade)" opacity=".55"/>
    <path d="m15 65 44-25 50 24-45 27z" fill="var(--light)"/>
    <path d="m15 65 49 26v9L15 74z" fill="var(--mid)"/><path d="m64 91 45-27v9L64 100z" fill="var(--shade)"/>
    <path d="m31 28 34-19 32 18-35 20z" fill="var(--light)"/>
    <path d="m31 28 31 19v29L31 58z" fill="url(#paint)"/><path d="m62 47 35-20v29L62 76z" fill="var(--shade)"/>
    <path d="m41 43 8 9-8 1m16-2-6 11m25-15 9-10m-9 21 9-10" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
    <path d="m42 20 20 12 21-12" stroke="var(--mid)" stroke-width="2"/>
  `,
  'Internships': `
    <path d="m20 57 49-24 37 19-46 26z" fill="var(--light)"/>
    <path d="m20 57 40 21v34l-40-22z" fill="url(#paint)"/><path d="m60 78 46-26v33l-46 27z" fill="var(--shade)"/>
    <path d="m36 49 1-13 22-12 19 10v13l-7 4V38L59 31 44 39v13z" fill="var(--shade)"/>
    <path d="m20 66 40 22 46-26" stroke="var(--shade)" stroke-width="2" opacity=".6"/>
    <path d="m43 76 9 5v8l-9-5z" fill="white"/>
  `,
  'Scholarships': `
    <path d="m20 82 49-24 39 18-49 25z" fill="var(--mid)"/>
    <path d="m20 82 39 19v9L20 92z" fill="var(--shade)"/><path d="m59 101 49-25v10l-49 24z" fill="white"/>
    <path d="m25 73 48-23 34 18-47 24z" fill="var(--light)"/>
    <path d="m25 73 35 19v8L25 81z" fill="var(--shade)"/>
    <path d="M34 40v23c12 13 36 17 52 2V42z" fill="var(--shade)"/>
    <path d="m14 37 48-22 49 20-49 23z" fill="url(#paint)"/>
    <path d="m14 37 48 21 49-23v5L62 63 14 42z" fill="var(--shade)"/>
    <path d="m62 36 34 5v20" stroke="var(--shade)" stroke-width="3" stroke-linecap="round"/><path d="m96 59-5 12 10-1z" fill="var(--shade)"/>
  `,
  'Startup funding': `
    <path d="m15 98 46-24 49 24-47 24z" fill="var(--mid)"/>
    <path d="m27 77 13-7 12 6-13 8z m21-15 14-8 12 7-14 8z m22-20 13-7 13 7-14 7z" fill="var(--light)"/>
    <path d="m27 77 12 7v17l-12-7z m21-15 12 7v27l-12-7z m22-20 12 7v35l-12-7z" fill="url(#paint)"/>
    <path d="m39 84 13-8v17l-13 8z m21-15 14-8v27l-14 8z m22-20 14-7v35l-14 7z" fill="var(--shade)"/>
    <path d="m23 55 23-18 15 6 32-25m-13 0 14-1-1 13" stroke="var(--shade)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  'Government schemes': `
    <path d="m14 91 48-25 50 25-49 27z" fill="var(--shade)"/>
    <path d="m19 83 44-23 43 23-43 24z" fill="var(--mid)"/>
    <path d="m24 79 39 20 37-21v9L63 108 24 88z" fill="var(--light)"/>
    <path d="M29 43v39l8 4V48z m15 8v39l8 4V57z m16 1v37l8-5V53z m15-9v37l8-5V44z" fill="url(#paint)"/>
    <path d="m17 38 45-25 45 23-45 25z" fill="var(--light)"/>
    <path d="m17 38 45 23 45-25v8L62 69 17 46z" fill="var(--shade)"/>
    <path d="m30 37 32-17 31 16-31 17z" fill="var(--mid)"/>
  `,
  'Conferences': `<rect x="27" y="21" width="66" height="67" rx="8" fill="url(#paint)"/><path d="M36 37h47M39 51h33m-33 12h24" stroke="white" stroke-width="4" stroke-linecap="round"/><circle cx="83" cy="84" r="18" fill="var(--shade)"/><path d="m74 84 6 6 11-13" stroke="white" stroke-width="3"/>`,
  'Workshops': `<path d="m21 33 37-12 40 13v55l-40-12-37 13z" fill="url(#paint)"/><path d="M58 22v55l40 12V34z" fill="var(--shade)"/><path d="m30 44 19-6m-19 17 19-6m18-9 23 8m-23 4 23 8" stroke="white" stroke-width="3" stroke-linecap="round"/>`,
  'Jobs': `<rect x="22" y="38" width="80" height="57" rx="9" fill="url(#paint)"/><path d="M43 38V25h37v13M22 58c23 17 55 17 80 0" stroke="var(--shade)" stroke-width="4"/><rect x="56" y="61" width="12" height="14" rx="3" fill="white"/>`,
  'Research': `<path d="M48 18h29m-22 0v36L29 95c-3 5 1 10 7 10h56c6 0 10-5 7-10L70 54V18" fill="url(#paint)" stroke="var(--shade)" stroke-width="3" stroke-linejoin="round"/><path d="m40 81 51 1 9 15c2 4-1 7-7 7H35c-5 0-8-4-5-9z" fill="var(--shade)" opacity=".7"/><circle cx="53" cy="71" r="4" fill="white"/><circle cx="69" cy="87" r="5" fill="white" opacity=".7"/>`
};
export function artwork(category, id) {
  const color = (categoryInfo[category] || ['spark', 'violet'])[1];
  const [light, mid, shade] = palettes[color];
  const key = String(id).replace(/[^a-zA-Z0-9]/g, '');
  const paint = 'paint' + key, pattern = 'pattern' + key;
  // SVG presentation attributes keep artwork compatible with the site's CSP.
  const body = (objects[category] || objects.Research)
    .replaceAll('var(--light)', light).replaceAll('var(--mid)', mid)
    .replaceAll('var(--shade)', shade).replaceAll('url(#paint)', 'url(#' + paint + ')');
  return '<svg class="card-art" viewBox="0 0 400 142" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs><linearGradient id="' + paint + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + light + '"/><stop offset=".55" stop-color="' + mid + '"/><stop offset="1" stop-color="' + shade + '"/></linearGradient>' +
    '<pattern id="' + pattern + '" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="' + shade + '" opacity=".22"/></pattern></defs>' +
    '<path fill="' + light + '" d="M0 0h400v142H0z"/><path fill="url(#' + pattern + ')" d="M0 0h400v142H0z"/>' +
    '<g fill="none" stroke="' + shade + '" stroke-opacity=".19" stroke-width="1.3"><path d="M-40 134Q72 17 196 85t248-52"/><path d="M-40 146Q72 29 196 97t248-52"/><path d="M-40 158Q72 41 196 109t248-52"/><path d="M-40 170Q72 53 196 121t248-52"/><circle cx="263" cy="75" r="72"/><circle cx="263" cy="75" r="57"/></g>' +
    '<g fill="' + shade + '" opacity=".55"><path d="m172 28 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><circle cx="145" cy="98" r="2.5"/><circle cx="343" cy="94" r="2.5"/></g>' +
    '<g transform="translate(207 5) scale(1.04)">' + body + '</g></svg>';
}
